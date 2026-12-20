#!/usr/bin/env node
/**
 * eval-probes.mjs: property probes for a site built during an eval run
 * (evals/README.md, layer 3). Maintainer tool. The skill's own scripts cover
 * most checks; these probes cover the non-negotiables they don't measure.
 *
 *   node <skill-dir>/dev/eval-probes.mjs <url> [--probes=a,b,...] [--json]
 *
 * Run from a folder where Playwright is installed (the project root after
 * `npm i -D playwright` and `npx playwright install chromium`).
 *
 * Probes:
 *   native-scroll      Three wheel ticks of 100px move the page by roughly that
 *                      much once it settles (0.5x to 2x). A page that jumps a
 *                      whole section per tick, or doesn't move, fails. Smooth
 *                      scroll libraries pass: they move the same distance later.
 *   keyboard-scroll    Page Down moves the page; End reaches the bottom; Home
 *                      returns to the top.
 *   no-overflow-390    At 390x844 the layout is 390px wide (a viewport meta tag is
 *                      present), the phone doesn't zoom out to fit wide content,
 *                      and the page can't be scrolled sideways.
 *   text-without-webgl With WebGL disabled, the page still has an h1, and at
 *                      least 95% of the words visible with WebGL are still in
 *                      the page.
 *   no-canvas          No visible canvas larger than 100x100 CSS px. Use it for
 *                      briefs where 3D should not earn its place.
 *
 * Exit codes: 0 all probes passed, 1 one or more failed, 3 setup error.
 */

import { createRequire } from "node:module";
import { join } from "node:path";

const ALL = ["native-scroll", "keyboard-scroll", "no-overflow-390", "text-without-webgl", "no-canvas"];
const SETTLE_MS = 1500; // wait for smooth scroll to finish
const WHEEL_TICKS = 3;
const WHEEL_PX = 100;
const WORDS_KEPT = 0.95; // share of words that must survive with WebGL off

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const flags = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => {
  const [k, v = "true"] = a.slice(2).split("=");
  return [k, v];
}));
for (const k of Object.keys(flags)) if (!["probes", "json"].includes(k)) bail(`unknown flag --${k}`);
if (!url) bail("usage: node dev/eval-probes.mjs <url> [--probes=a,b] [--json]");
const probes = flags.probes ? flags.probes.split(",") : ALL.filter((p) => p !== "no-canvas");
for (const p of probes) if (!ALL.includes(p)) bail(`unknown probe ${p}; known: ${ALL.join(", ")}`);

function bail(msg) {
  console.error(`eval-probes: ${msg}`);
  process.exit(3);
}

let playwright;
try {
  playwright = createRequire(join(process.cwd(), "package.json"))("playwright");
} catch {
  bail("Playwright not found in this folder. Run: npm i -D playwright && npx playwright install chromium");
}

const results = [];
const record = (probe, ok, detail) => results.push({ probe, ok, detail });

async function open(browser, viewport, extra = {}) {
  const ctx = await browser.newContext({ viewport, ...extra });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(SETTLE_MS);
  return { ctx, page };
}
const words = (t) => new Set(t.toLowerCase().match(/[\p{L}\p{N}']{3,}/gu) ?? []);

let browser, browserOff;
try {
  browser = await playwright.chromium.launch();

  if (probes.includes("native-scroll")) {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 });
    await page.mouse.move(720, 450);
    const y0 = await page.evaluate(() => scrollY);
    const room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
    if (room < WHEEL_TICKS * WHEEL_PX * 2) {
      record("native-scroll", true, `only ${Math.round(room)}px left to scroll; too short to test`);
      await ctx.close();
    } else {
    for (let i = 0; i < WHEEL_TICKS; i++) {
      await page.mouse.wheel(0, WHEEL_PX);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(SETTLE_MS);
    const moved = (await page.evaluate(() => scrollY)) - y0;
    const want = WHEEL_TICKS * WHEEL_PX;
    const ratio = moved / want;
    record("native-scroll", ratio >= 0.5 && ratio <= 2, `${WHEEL_TICKS} wheel ticks of ${WHEEL_PX}px moved ${Math.round(moved)}px (ratio ${ratio.toFixed(2)})`);
    await ctx.close();
    }
  }

  if (probes.includes("keyboard-scroll")) {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 });
    // Focus the document without clicking, so no link or control is hit.
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      document.body.tabIndex = -1;
      document.body.focus({ preventScroll: true });
      document.body.removeAttribute("tabindex");
    });
    const read = () => page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight }));
    const a = await read();
    if (a.max < 200) {
      record("keyboard-scroll", true, `page is only ${Math.round(a.max)}px taller than the window; nothing to page through`);
      await ctx.close();
    } else {
    await page.keyboard.press("PageDown");
    await page.waitForTimeout(SETTLE_MS);
    const b = await read();
    await page.keyboard.press("End");
    await page.waitForTimeout(SETTLE_MS);
    const c = await read();
    await page.keyboard.press("Home");
    await page.waitForTimeout(SETTLE_MS);
    const d = await read();
    const ok = b.y - a.y > 200 && c.y >= c.max - 4 && d.y <= 4;
    record("keyboard-scroll", ok, `PageDown +${Math.round(b.y - a.y)}px, End at ${Math.round(c.y)}/${Math.round(c.max)}, Home at ${Math.round(d.y)}`);
    await ctx.close();
    }
  }

  if (probes.includes("no-overflow-390")) {
    const { ctx, page } = await open(browser, { width: 390, height: 844 }, { deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    // A phone shows overflow in one of two ways: it zooms the page out to fit the
    // wide content (innerWidth grows past clientWidth), or the page scrolls sideways.
    // Content clipped by overflow-x: hidden shows neither, so it is not overflow.
    const m = await page.evaluate(async () => {
      const el = document.scrollingElement ?? document.documentElement;
      el.scrollLeft = 10000;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const scrolled = el.scrollLeft;
      el.scrollLeft = 0;
      const layout = document.documentElement.clientWidth;
      return { layout, zoomOut: Math.round(innerWidth - layout), scrolled: Math.round(scrolled) };
    });
    if (m.layout > 391)
      record("no-overflow-390", false, `the layout is ${m.layout}px wide on a 390px phone: add <meta name="viewport" content="width=device-width, initial-scale=1">`);
    else {
      const o = Math.max(m.zoomOut, m.scrolled);
      record("no-overflow-390", o <= 1, o <= 1 ? "no sideways overflow" : `content is ${o}px wider than the phone (zoomed out ${m.zoomOut}px, scrolls ${m.scrolled}px)`);
    }
    await ctx.close();
  }

  if (probes.includes("text-without-webgl")) {
    const on = await open(browser, { width: 1440, height: 900 });
    const textOn = await on.page.evaluate(() => document.body.innerText);
    await on.ctx.close();
    browserOff = await playwright.chromium.launch({ args: ["--disable-webgl", "--disable-3d-apis"] });
    const off = await open(browserOff, { width: 1440, height: 900 });
    const state = await off.page.evaluate(() => ({
      webgl: !!document.createElement("canvas").getContext("webgl2"),
      h1: !!document.querySelector("h1")?.textContent.trim(),
      text: document.body.innerText,
    }));
    await off.ctx.close();
    if (state.webgl) record("text-without-webgl", false, "WebGL2 stayed available; the probe could not turn it off");
    else {
      const a = words(textOn);
      const b = words(state.text);
      const kept = a.size ? [...a].filter((w) => b.has(w)).length / a.size : 1;
      const missing = [...a].filter((w) => !b.has(w)).slice(0, 8);
      record("text-without-webgl", state.h1 && kept >= WORDS_KEPT,
        `h1 ${state.h1 ? "present" : "missing"}; ${(kept * 100).toFixed(1)}% of ${a.size} words kept${missing.length ? `; missing: ${missing.join(", ")}` : ""}`);
    }
  }

  if (probes.includes("no-canvas")) {
    const { ctx, page } = await open(browser, { width: 1440, height: 900 });
    const n = await page.evaluate(() =>
      [...document.querySelectorAll("canvas")].filter((c) => {
        const r = c.getBoundingClientRect();
        return r.width > 100 && r.height > 100 && getComputedStyle(c).display !== "none";
      }).length,
    );
    record("no-canvas", n === 0, `${n} visible canvas element(s) larger than 100x100`);
    await ctx.close();
  }
} catch (e) {
  console.error(`eval-probes: ${e.message}`);
  await browser?.close();
  await browserOff?.close();
  process.exit(3);
} finally {
  await browser?.close();
  await browserOff?.close();
}

const failed = results.filter((r) => !r.ok);
if (flags.json) console.log(JSON.stringify({ url, ok: failed.length === 0, results }, null, 2));
else {
  for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.probe}  ${r.detail}`);
  console.log(`\neval-probes: ${results.length - failed.length}/${results.length} passed`);
}
process.exit(failed.length ? 1 : 0);

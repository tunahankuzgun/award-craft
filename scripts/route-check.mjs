#!/usr/bin/env node
/*
 * route-check.mjs: check navigation between pages of a multi-page or SPA site.
 *
 * It catches the bugs a still screenshot cannot: a new page that opens at the old
 * scroll position, a back button that loses the place, and a page that scrolls
 * sideways on a phone.
 *
 * Usage (run from the project root, where Playwright is installed):
 *   npm i -D playwright
 *   npx playwright install chromium
 *   node <skill-dir>/scripts/route-check.mjs <baseUrl> <path1> <path2> [...] [--wait=2500] [--out=./route-report.json]
 *   e.g. node <skill-dir>/scripts/route-check.mjs http://localhost:3000 / /about /work
 *
 * For each consecutive pair of paths (A to B), at desktop (1440x900) and mobile
 * (390x844, touch):
 *   1. Load A and wait.
 *   2. Scroll to the bottom with mouse-wheel steps, so smooth-scroll libraries
 *      engage, then wait for scrollY to settle. (If the wheel does not reach the
 *      bottom, it falls back to window.scrollTo and says so.)
 *   3. Find a visible a[href] whose pathname is B (trailing slash ignored). Links
 *      inside header, nav or footer are preferred. On mobile, if the link is
 *      hidden, it opens the first button with aria-expanded="false" in the header
 *      and looks again. Still hidden: "link not visible". No such link: "no link".
 *   4. Click it (tap on mobile), wait for the URL to change, wait --wait, let
 *      scrollY settle, and record scrollY. PASS when it is under 50.
 *   5. Go back, wait, and record the restored scrollY. This is a WARNING ONLY and
 *      never fails the run: it is marked "?" in the table (and noted) when the
 *      restored scrollY is more than 100 px away from where A was left.
 * Routes: "about" (no leading slash), "/work?x=1" (query) and a base URL with a
 * sub-path all work. Links are matched on pathname + search, trailing slash
 * ignored. For a sub-path base, end it with a slash ("http://host/app/") and
 * give routes without a leading slash ("about"); "/about" means host-relative.
 * Also recorded for every page at every width: horizontal overflow, which is
 * scrollWidth minus innerWidth. Any value over 0 is a failure.
 *
 * Output: a table on screen and route-report.json (in the current directory, or
 * --out). Exit code 1 when any check fails. A page that cannot scroll (short page)
 * is noted, because the scroll check proves little there.
 *
 * Playwright is resolved from the current working directory, so the script can
 * live in the skill folder. Chromium only.
 */

import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const INSTALL_HELP = [
  "Playwright is not installed or cannot be imported from the current directory.",
  "Run from the project root (where package.json is), then:",
  "  npm i -D playwright",
  "  npx playwright install chromium",
].join("\n");

async function loadPlaywright() {
  // 1. Preferred: resolve from the current directory (the project), anchored there.
  try {
    const require = createRequire(join(process.cwd(), "package.json"));
    return require("playwright");
  } catch {
    /* not found from the cwd */
  }
  // 2. Last resort: a plain ESM import resolves from THIS script's folder.
  try {
    return await import("playwright");
  } catch {
    return null;
  }
}

const USAGE =
  "Usage: node <skill-dir>/scripts/route-check.mjs <baseUrl> <path1> <path2> [...] [--wait=2500] [--out=./route-report.json]";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));
if (positional.length < 3) {
  console.error(USAGE);
  console.error("Give a base URL and at least two paths.");
  process.exit(1);
}
const [baseUrl, ...paths] = positional;
let base;
try {
  base = new URL(baseUrl);
} catch {
  console.error(`Not a valid base URL: ${baseUrl}`);
  process.exit(1);
}
const waitFlag = flags.find((f) => f.startsWith("--wait="));
const waitMs = waitFlag ? Number(waitFlag.split("=")[1]) : 2500;
if (!Number.isFinite(waitMs) || waitMs < 0) {
  console.error("--wait must be a non-negative number of milliseconds");
  process.exit(1);
}
const outFlag = flags.find((f) => f.startsWith("--out="));
const outFile = resolve(outFlag ? outFlag.slice("--out=".length) : "route-report.json");

const playwright = await loadPlaywright();
if (!playwright) {
  console.error(INSTALL_HELP);
  process.exit(1);
}

const PROFILES = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, context: {}, touch: false },
  {
    name: "mobile",
    viewport: { width: 390, height: 844 },
    context: { isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    touch: true,
  },
];
const TOP_LIMIT = 50; // px: scrollY after navigation must be under this
const BACK_TOLERANCE = 100; // px: restored scrollY should be this close to where A was left

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Resolve a route against the base URL. A route without a leading slash ("about") or
// with a query ("/work?x=1") works. A base with a sub-path needs a trailing slash
// to keep it ("http://host/app/" + "about" = /app/about); "/about" is host-relative.
const urlFor = (p) => new URL(p, base).href;
const trim = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p) || "/";
// Comparison key: pathname + search, trailing slash ignored.
const routeKey = (href) => {
  const u = new URL(href, base);
  return trim(u.pathname) + u.search;
};

// Wait until scrollY stops changing (smooth scroll finished), up to maxMs.
async function settleScroll(page, maxMs = 6000) {
  let last = await page.evaluate(() => window.scrollY);
  let stableSince = Date.now();
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    await sleep(100);
    const y = await page.evaluate(() => window.scrollY);
    if (Math.abs(y - last) > 0.5) {
      last = y;
      stableSince = Date.now();
    } else if (Date.now() - stableSince >= 400) break;
  }
  return Math.round(await page.evaluate(() => window.scrollY));
}

const maxScrollOf = (page) =>
  page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));

// Scroll to the bottom using wheel steps. Returns { y, max, fallback }.
async function scrollToBottom(page, viewport) {
  const max = await maxScrollOf(page);
  if (max <= 0) return { y: 0, max, fallback: false };
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  for (let i = 0; i < 150; i++) {
    const y = await page.evaluate(() => window.scrollY);
    const nowMax = await maxScrollOf(page);
    if (y >= nowMax - 2) break;
    await page.mouse.wheel(0, 700);
    await sleep(60);
  }
  let y = await settleScroll(page);
  let fallback = false;
  const finalMax = await maxScrollOf(page);
  if (y < finalMax * 0.9) {
    fallback = true;
    await page.evaluate((top) => window.scrollTo(0, top), finalMax);
    y = await settleScroll(page);
  }
  return { y, max: finalMax, fallback };
}

// Runs in the page. Tags the best visible link to targetPath with data-rc-target.
// Returns { found, visible }. Header, nav and footer links are preferred.
function tagLink(targetKey) {
  document.querySelectorAll("[data-rc-target]").forEach((n) => n.removeAttribute("data-rc-target"));
  const norm = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p) || "/";
  const matches = [];
  for (const a of document.querySelectorAll("a[href]")) {
    let u;
    try {
      u = new URL(a.href);
    } catch {
      continue;
    }
    if (u.origin !== location.origin || norm(u.pathname) + u.search !== targetKey) continue;
    matches.push(a);
  }
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    if (typeof el.checkVisibility === "function") {
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    }
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const visible = matches.filter(isVisible);
  if (visible.length === 0) return { found: matches.length > 0, visible: false };
  const chrome = (el) => (el.closest("header, nav, footer") ? 0 : 1);
  visible.sort((a, b) => chrome(a) - chrome(b));
  visible[0].setAttribute("data-rc-target", "1");
  return { found: true, visible: true };
}

// On mobile, a link may sit behind a menu button. Try the first collapsed button in the header.
async function openMenuIfNeeded(page) {
  const btn = page.locator('header button[aria-expanded="false"]').first();
  if ((await btn.count()) === 0) return false;
  try {
    await btn.tap({ timeout: 3000 });
    await sleep(600);
    return true;
  } catch {
    return false;
  }
}

async function checkPair(browser, profile, from, to) {
  const row = {
    from,
    to,
    viewport: profile.name,
    status: "pass",
    notes: [],
    overflowX: null,
    scrollBefore: null,
    scrollMax: null,
    scrollAfter: null,
    backScroll: null,
    backOk: null,
  };
  const fail = (msg) => {
    row.status = "fail";
    row.notes.push(msg);
  };
  let context = null;
  try {
    context = await browser.newContext({ viewport: profile.viewport, ...profile.context });
    const page = await context.newPage();
    await page.goto(urlFor(from), { waitUntil: "load" });
    await sleep(waitMs);

    row.overflowX = await page.evaluate(() =>
      Math.max(0, Math.round(Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0) - window.innerWidth)),
    );

    if (row.overflowX > 0) fail(`horizontal overflow ${row.overflowX}px on ${from}`);

    const sc = await scrollToBottom(page, profile.viewport);
    row.scrollBefore = sc.y;
    row.scrollMax = sc.max;
    if (sc.max <= 0) row.notes.push("page cannot scroll; the scroll check proves little");
    if (sc.fallback) row.notes.push("wheel did not reach the bottom; used scrollTo");

    const targetKey = routeKey(to);
    let tag = await page.evaluate(tagLink, targetKey);
    if (!tag.visible && profile.touch) {
      if (await openMenuIfNeeded(page)) tag = await page.evaluate(tagLink, targetKey);
    }
    if (!tag.found) {
      fail("no link");
      return row;
    }
    if (!tag.visible) {
      fail("link not visible");
      return row;
    }

    const link = page.locator("[data-rc-target]").first();
    if (profile.touch) await link.tap({ timeout: 5000 });
    else await link.click({ timeout: 5000 });

    try {
      await page.waitForURL((u) => routeKey(u.href) === targetKey, { timeout: 8000 });
    } catch {
      fail(`URL did not change to ${to} (now ${routeKey(page.url())})`);
      return row;
    }
    await sleep(waitMs);
    row.scrollAfter = await settleScroll(page);
    if (row.scrollAfter >= TOP_LIMIT) fail(`scrollY ${row.scrollAfter} after navigation (expected under ${TOP_LIMIT})`);

    await page.goBack({ waitUntil: "load" }).catch(() => {});
    await sleep(waitMs);
    row.backScroll = await settleScroll(page);
    row.backOk = sc.max <= 0 ? true : Math.abs(row.backScroll - row.scrollBefore) <= BACK_TOLERANCE;
    if (!row.backOk) row.notes.push(`warning: back restored scrollY ${row.backScroll}, was ${row.scrollBefore}`);
    if (routeKey(page.url()) !== routeKey(from)) row.notes.push(`warning: back landed on ${routeKey(page.url())}`);
  } catch (err) {
    fail(`error: ${String(err?.message ?? err).split("\n")[0]}`);
  } finally {
    await context?.close().catch(() => {});
  }
  return row;
}

// Overflow on the last page, which is never a "from" page.
async function checkOverflowOnly(browser, profile, path) {
  let context = null;
  try {
    context = await browser.newContext({ viewport: profile.viewport, ...profile.context });
    const page = await context.newPage();
    await page.goto(urlFor(path), { waitUntil: "load" });
    await sleep(waitMs);
    return await page.evaluate(() =>
      Math.max(0, Math.round(Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth ?? 0) - window.innerWidth)),
    );
  } catch {
    return null;
  } finally {
    await context?.close().catch(() => {});
  }
}

let browser;
try {
  browser = await playwright.chromium.launch({ headless: true });
} catch (err) {
  console.error(`browser launch failed: ${err.message}\nTry: npx playwright install chromium`);
  process.exit(1);
}

const report = { baseUrl, timestamp: new Date().toISOString(), waitMs, topLimit: TOP_LIMIT, rows: [], overflow: [] };
try {
  for (const profile of PROFILES) {
    for (let i = 0; i < paths.length - 1; i++) {
      report.rows.push(await checkPair(browser, profile, paths[i], paths[i + 1]));
    }
    const last = paths[paths.length - 1];
    const ov = await checkOverflowOnly(browser, profile, last);
    report.overflow.push({ viewport: profile.name, path: last, overflowX: ov });
    if (ov > 0) {
      report.rows.push({
        from: last, to: "(overflow check)", viewport: profile.name, status: "fail",
        notes: [`horizontal overflow ${ov}px on ${last}`], overflowX: ov,
      });
    }
  }
} finally {
  try {
    await browser.close();
  } catch (err) {
    console.warn(`browser close failed: ${err.message}`);
  }
}

await writeFile(outFile, JSON.stringify(report, null, 2));

const cell = (v) => (v === null || v === undefined ? "-" : String(v));
const header = ["route", "viewport", "result", "scrollY@B", "back", "overflowX", "notes"];
const lines = report.rows.map((r) => [
  `${r.from} -> ${r.to}`,
  r.viewport,
  r.status.toUpperCase(),
  cell(r.scrollAfter),
  r.backScroll === null || r.backScroll === undefined ? "-" : `${r.backScroll}${r.backOk ? "" : "?"}`,
  cell(r.overflowX),
  r.notes.join("; "),
]);
const widths = header.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i].length)));
const fmt = (cols) => cols.map((c, i) => c.padEnd(widths[i])).join("  ");
console.log(`Base: ${baseUrl}  wait=${waitMs}ms`);
console.log(fmt(header));
console.log(widths.map((w) => "-".repeat(w)).join("  "));
for (const l of lines) console.log(fmt(l));

const failed = report.rows.filter((r) => r.status === "fail").length;
console.log(`${report.rows.length - failed} passed, ${failed} failed`);
console.log('Legend: back = scrollY after going back; "?" = not restored (warning only, does not fail). scrollY@B must be under ' + TOP_LIMIT + ".");
console.log(`Wrote ${outFile}`);
if (failed > 0) process.exitCode = 1;

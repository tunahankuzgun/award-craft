#!/usr/bin/env node
/*
 * scroll-signature.mjs: check that the visible state at a scroll depth does not
 * depend on how the visitor got there.
 *
 * The rule (references/motion.md, "Scroll stories"): a depth reached by scrolling
 * forward, by scrolling backward, by a direct jump, or after a reload looks the
 * same. A mismatch means some state came from history, not from position.
 *
 * Usage (run from the project root, where Playwright is installed):
 *   npm i -D playwright
 *   npx playwright install chromium        # add firefox webkit to check other engines
 *   node <skill-dir>/scripts/scroll-signature.mjs <url> [--depths=0.15,0.4,0.65,0.9] [--at=#id1,#id2]
 *     [--size=1440x900] [--settle=1200] [--wait=4500] [--threshold=0.5] [--out=./screenshots/signature]
 *     [--reduced] [--browser=chromium|firefox|webkit]
 *
 * Playwright is resolved from the current working directory, so the script can
 * live in the skill folder. Alternatively, copy it into the project.
 *
 * Depths are fractions of the maximum scroll (scrollHeight - innerHeight).
 * --at=#a,#b uses the center of each element instead (clamped to the scroll range).
 * Per depth, four modes capture the viewport:
 *   forward   from the top, window.scrollTo in about 30 steps, one per animation frame
 *   backward  from the bottom, the same steps upward
 *   jump      from the top, one scrollTo
 *   reload    scroll there, reload, wait --wait, then set the scroll exactly again
 * Every mode starts from a fresh page load, so a mismatch belongs to the mode that
 * shows it, not to state an earlier mode left behind. Each load waits --wait.
 * It scrolls with scrollTo, not the wheel. Forward is the reference. Each other
 * mode is compared with it, pixel by pixel, in a blank page (PNG decoded through
 * a 2D canvas, as frame-metrics.mjs does). A pixel differs when its largest channel
 * difference is above PIXEL_DELTA of 255. A mode mismatches when the share of
 * differing pixels is above --threshold percent. A diff image is written for each
 * mismatch (changed pixels in red).
 *
 * Settling: after each move the script takes a screenshot every SETTLE_POLL_MS and
 * accepts the first two consecutive ones that match. It gives up at --settle x 3.
 * A depth that never settles is reported: the scene does not come to rest, and that
 * is a finding by itself. Set --settle to the longest glide you expect.
 *
 * Optional state probe. If the page defines window.__scene.state (a function, may be
 * async, returning JSON such as the camera pose and the active chapter), the script
 * calls it after each settle and compares the results too. Numbers match within
 * STATE_EPSILON, everything else must be equal. The differing keys are printed, as
 * dotted paths. It is an optional member of the window.__scene hook (the rest of
 * the hook is read by frame-metrics.mjs; only this script reads state). Ship it only
 * in development or behind a flag such as ?debug.
 * Without it, only pixels are compared.
 *
 * Output: signature.json in --out (all numbers, states, settle results), and a
 * PNG per depth and mode. Exit codes:
 *   0  every depth matches in every mode and settles
 *   1  one or more mismatches or unsettled depths
 *   3  setup error: Playwright missing, browser launch failed, bad arguments, the
 *      page failed to load, the page does not scroll, or an --at element is missing
 *
 * --wait: milliseconds after each load, for loaders and intros. The default is
 * 4500, as in screenshot.mjs. A run makes four loads per depth, so pass a smaller
 * --wait on a page with no loader.
 * --reduced runs with prefers-reduced-motion: reduce.
 * Firefox does not support isMobile; this script does not use it.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

// Thresholds. These are starting points, not standards. Tune them for the brief.
const PIXEL_DELTA = 8; // max channel difference (of 255) above which a pixel differs
const DEFAULT_THRESHOLD_PCT = 0.5; // share of differing pixels that counts as a mismatch
const SETTLE_POLL_MS = 200; // gap between the two screenshots of a settle check
const SETTLE_SAME_PCT = 0.05; // two screenshots "match" when fewer pixels than this differ
const SETTLE_CAP_FACTOR = 3; // give up at --settle x this
const STEPS = 30; // scroll steps for forward and backward
const STATE_EPSILON = 1e-3; // numbers in the state probe differ above this
const DEFAULT_DEPTHS = "0.15,0.4,0.65,0.9";

const INSTALL_HELP = [
  "Playwright is not installed or cannot be imported from the current directory.",
  "Run from the project root (where package.json is), then:",
  "  npm i -D playwright",
  "  npx playwright install chromium        # add firefox webkit to check other engines",
].join("\n");

async function loadPlaywright() {
  // 1. Preferred: resolve from the current directory (the project), anchored there.
  try {
    const require = createRequire(join(process.cwd(), "package.json"));
    return require("playwright");
  } catch (err) {
    // Only "not installed here" falls through; a broken install should say why.
    if (err?.code !== "MODULE_NOT_FOUND") {
      console.error(`Playwright was found but failed to load: ${err?.message ?? err}`);
      return null;
    }
  }
  // 2. Last resort: a plain ESM import resolves from THIS script's folder (the
  //    skill), not the cwd. It only works if the script was copied into the project.
  try {
    return await import("playwright");
  } catch {
    return null;
  }
}

// ---------- arguments ----------

const ENGINES = ["chromium", "firefox", "webkit"];
const USAGE =
  "Usage: node <skill-dir>/scripts/scroll-signature.mjs <url> [--depths=0.15,0.4,0.65,0.9] [--at=#id1,#id2] [--size=1440x900] " +
  "[--settle=1200] [--wait=4500] [--threshold=0.5] [--out=./screenshots/signature] [--reduced] [--browser=chromium|firefox|webkit]";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));
const url = positional[0];
// Reject anything else, so a typo such as "--wait 9000" can't silently run with the defaults.
const badFlag = flags.find(
  (f) => !/^--(depths|at|size|settle|wait|threshold|out|browser)=.+$/.test(f) && f !== "--reduced",
);
const fail = (msg) => {
  console.error(msg);
  process.exit(3);
};
if (!url || positional.length > 1 || badFlag) {
  if (badFlag) console.error(`Unknown or empty flag: ${badFlag}. Use the --flag=value form.`);
  if (positional.length > 1) console.error(`Unexpected argument: ${positional[1]}. Use the --flag=value form.`);
  console.error(USAGE);
  process.exit(3);
}
const flagValue = (name) => {
  const f = flags.find((x) => x.startsWith(`--${name}=`));
  return f ? f.slice(name.length + 3) : null;
};

const outDir = resolve(flagValue("out") ?? "./screenshots/signature");
const settleMs = flagValue("settle") !== null ? Number(flagValue("settle")) : 1200;
const waitMs = flagValue("wait") !== null ? Number(flagValue("wait")) : 4500;
const thresholdPct = flagValue("threshold") !== null ? Number(flagValue("threshold")) : DEFAULT_THRESHOLD_PCT;
const browserName = flagValue("browser") ?? "chromium";
const reduced = flags.includes("--reduced");
if (!Number.isFinite(settleMs) || settleMs < SETTLE_POLL_MS) fail(`--settle must be a number of milliseconds, at least ${SETTLE_POLL_MS}`);
if (!Number.isFinite(waitMs) || waitMs < 0) fail("--wait must be a non-negative number of milliseconds");
if (!Number.isFinite(thresholdPct) || thresholdPct < 0) fail("--threshold must be a non-negative percentage");
if (!ENGINES.includes(browserName)) fail(`--browser must be one of: ${ENGINES.join(", ")}`);

const sizeMatch = /^(\d+)x(\d+)$/.exec(flagValue("size") ?? "1440x900");
if (!sizeMatch) fail("--size must look like 1440x900");
const viewport = { width: Number(sizeMatch[1]), height: Number(sizeMatch[2]) };

const atList = flagValue("at") ? flagValue("at").split(",").map((s) => s.trim()).filter(Boolean) : null;
const depthList = (flagValue("depths") ?? DEFAULT_DEPTHS).split(",").map(Number);
if (!atList && (depthList.some((d) => !Number.isFinite(d) || d < 0 || d > 1) || depthList.length === 0)) {
  fail("--depths must be fractions from 0 to 1, like 0.15,0.4,0.65,0.9");
}

const playwright = await loadPlaywright();
if (!playwright) {
  console.error(INSTALL_HELP);
  process.exit(3);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- code that runs in the page ----------
// These functions are serialized into the browser. They must not use outer variables.

// Returns the scroll positions (px) for the requested depths or elements.
function resolveTargets({ depths, at }) {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (at) {
    return {
      max,
      targets: at.map((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { label: sel, error: "no element matches" };
        const r = el.getBoundingClientRect();
        const y = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
        return { label: sel, y: Math.round(Math.min(max, Math.max(0, y))) };
      }),
    };
  }
  return { max, targets: depths.map((d) => ({ label: String(d), y: Math.round(max * d) })) };
}

// Walks from `from` to `to` in steps, one scrollTo per animation frame.
async function walk({ from, to, steps }) {
  window.scrollTo(0, from);
  for (let k = 1; k <= steps; k++) {
    window.scrollTo(0, from + ((to - from) * k) / steps);
    await new Promise((r) => requestAnimationFrame(() => r()));
  }
  window.scrollTo(0, to);
}

async function readState() {
  const s = window.__scene;
  if (!s || typeof s.state !== "function") return { has: false };
  try {
    return { has: true, value: JSON.parse(JSON.stringify(await s.state())) };
  } catch (e) {
    return { has: true, error: String(e && e.message ? e.message : e) };
  }
}

// Compares two PNG data URLs. Returns the share of pixels whose max channel difference is above delta.
async function diffImages({ urlA, urlB, delta, makeImage }) {
  const load = async (u) => {
    const img = new Image();
    img.src = u;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0);
    return cx.getImageData(0, 0, cv.width, cv.height);
  };
  const A = await load(urlA);
  const B = await load(urlB);
  if (A.width !== B.width || A.height !== B.height) return { error: "image sizes differ", changedPct: 100, diffUrl: null };
  const n = A.width * A.height;
  const out = makeImage ? new ImageData(A.width, A.height) : null;
  let changed = 0;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const m = Math.max(
      Math.abs(A.data[i] - B.data[i]),
      Math.abs(A.data[i + 1] - B.data[i + 1]),
      Math.abs(A.data[i + 2] - B.data[i + 2]),
    );
    const hit = m > delta;
    if (hit) changed++;
    if (out) {
      if (hit) {
        out.data[i] = 255;
        out.data[i + 1] = 40;
        out.data[i + 2] = 40;
      } else {
        const g = Math.round(((A.data[i] + A.data[i + 1] + A.data[i + 2]) / 3) * 0.35);
        out.data[i] = out.data[i + 1] = out.data[i + 2] = g;
      }
      out.data[i + 3] = 255;
    }
  }
  let diffUrl = null;
  if (out) {
    const cv = document.createElement("canvas");
    cv.width = A.width;
    cv.height = A.height;
    cv.getContext("2d").putImageData(out, 0, 0);
    diffUrl = cv.toDataURL("image/png");
  }
  return { changedPct: Math.round((10000 * changed) / n) / 100, diffUrl };
}

// ---------- node side ----------

const toDataUrl = (buf) => "data:image/png;base64," + buf.toString("base64");
const slug = (s) => String(s).replace(/[^\w.-]+/g, "_").slice(0, 30);

// Flattens JSON to dotted paths, and lists the paths that differ.
function stateDiff(a, b) {
  const flat = (v, path, out) => {
    if (v !== null && typeof v === "object") {
      for (const k of Object.keys(v)) flat(v[k], path ? `${path}.${k}` : k, out);
      if (!Object.keys(v).length) out[path] = Array.isArray(v) ? "[]" : "{}";
    } else out[path] = v;
    return out;
  };
  const fa = flat(a, "", {});
  const fb = flat(b, "", {});
  const keys = new Set([...Object.keys(fa), ...Object.keys(fb)]);
  const diffs = [];
  for (const k of keys) {
    const x = fa[k];
    const y = fb[k];
    const same =
      typeof x === "number" && typeof y === "number" ? Math.abs(x - y) <= STATE_EPSILON : x === y;
    if (!same) diffs.push(k || "(root)");
  }
  return diffs;
}

async function run() {
  const report = {
    url,
    timestamp: new Date().toISOString(),
    browser: browserName,
    size: `${viewport.width}x${viewport.height}`,
    reducedMotion: reduced,
    settleMs,
    thresholds: { PIXEL_DELTA, thresholdPct, SETTLE_SAME_PCT, SETTLE_POLL_MS, SETTLE_CAP_FACTOR, STEPS, STATE_EPSILON },
    maxScroll: null,
    depths: [],
    findings: [],
  };
  let browser = null;
  let decoderContext = null;
  let context = null;
  try {
    await mkdir(outDir, { recursive: true });
    try {
      browser = await playwright[browserName].launch({ headless: true });
    } catch (err) {
      throw Object.assign(new Error(`browser launch failed: ${err.message}\nTry: npx playwright install ${browserName}`), { setup: true });
    }
    decoderContext = await browser.newContext();
    const decoder = await decoderContext.newPage();
    await decoder.goto("about:blank");
    context = await browser.newContext({ viewport, ...(reduced ? { reducedMotion: "reduce" } : {}) });
    const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: "load" });
    } catch (err) {
      throw Object.assign(new Error(`the page failed to load: ${err.message}`), { setup: true });
    }
    await sleep(waitMs); // loaders, fonts, and intro animations

    const { max, targets } = await page.evaluate(resolveTargets, { depths: depthList, at: atList });
    report.maxScroll = max;
    if (max <= 0) throw Object.assign(new Error("the page does not scroll (scrollHeight is not above the viewport height)."), { setup: true });
    const missing = targets.filter((t) => t.error);
    if (missing.length) {
      throw Object.assign(new Error(`--at: ${missing.map((t) => `${t.label}: ${t.error}`).join("; ")}`), { setup: true });
    }

    const shot = async () => toDataUrl(await page.screenshot());
    const pixelDiff = (urlA, urlB, makeImage) => decoder.evaluate(diffImages, { urlA, urlB, delta: PIXEL_DELTA, makeImage });

    // Wait for two consecutive screenshots, SETTLE_POLL_MS apart, to match. Returns the last one.
    const settle = async () => {
      const cap = settleMs * SETTLE_CAP_FACTOR;
      const t0 = Date.now();
      let prev = await shot();
      for (;;) {
        await sleep(SETTLE_POLL_MS);
        const cur = await shot();
        const d = await pixelDiff(prev, cur, false);
        if (d.changedPct <= SETTLE_SAME_PCT) return { dataUrl: cur, settled: true, ms: Date.now() - t0 };
        prev = cur;
        if (Date.now() - t0 >= cap) return { dataUrl: cur, settled: false, ms: Date.now() - t0 };
      }
    };

    console.log(`${url}  ${report.size}${reduced ? "  reduced motion" : ""}  max scroll ${max}px`);
    let fi = 0;
    for (const t of targets) {
      const idx = fi++;
      const rec = { label: t.label, y: t.y, modes: {}, comparisons: {}, match: true };
      report.depths.push(rec);
      console.log(`\n== depth ${t.label} (scrollY ${t.y}) ==`);

      // Each mode starts from a fresh load, so state left behind by one mode
      // (a latch, a played intro) can't show up as a mismatch in the next.
      const freshLoad = async () => {
        await page.goto(url, { waitUntil: "load" });
        await sleep(waitMs);
      };
      const capture = async (mode) => {
        if (mode === "forward") {
          await freshLoad();
          await page.evaluate(() => window.scrollTo(0, 0));
          await sleep(SETTLE_POLL_MS);
          await page.evaluate(walk, { from: 0, to: t.y, steps: STEPS });
        } else if (mode === "backward") {
          await freshLoad();
          await page.evaluate((y) => window.scrollTo(0, y), max);
          await sleep(SETTLE_POLL_MS);
          await page.evaluate(walk, { from: max, to: t.y, steps: STEPS });
        } else if (mode === "jump") {
          await freshLoad();
          await page.evaluate(() => window.scrollTo(0, 0));
          await sleep(SETTLE_POLL_MS);
          await page.evaluate((y) => window.scrollTo(0, y), t.y);
        } else {
          await page.evaluate((y) => window.scrollTo(0, y), t.y);
          await sleep(SETTLE_POLL_MS);
          await page.reload({ waitUntil: "load" });
          await sleep(waitMs);
          await page.evaluate((y) => window.scrollTo(0, y), t.y); // restoration may differ; set exactly
        }
        const s = await settle();
        const actualY = await page.evaluate(() => Math.round(window.scrollY));
        const file = `d${idx}-${slug(t.label)}-${mode}.png`;
        await writeFile(join(outDir, file), Buffer.from(s.dataUrl.split(",")[1], "base64"));
        const st = await page.evaluate(readState);
        const entry = { file, settled: s.settled, settleMs: s.ms, scrollY: actualY, state: st.has ? (st.error ? { error: st.error } : st.value) : null, dataUrl: s.dataUrl };
        rec.modes[mode] = entry;
        if (!s.settled) {
          const msg = `depth ${t.label}, ${mode}: did not settle within ${settleMs * SETTLE_CAP_FACTOR} ms. The scene does not come to rest.`;
          report.findings.push(msg);
          console.log(`  UNSETTLED ${msg}`);
        }
        if (Math.abs(actualY - t.y) > 2) {
          console.log(`  note: ${mode} ended at scrollY ${actualY}, not ${t.y} (the page may snap or lock scroll).`);
        }
      };

      for (const mode of ["forward", "backward", "jump", "reload"]) await capture(mode);

      const ref = rec.modes.forward;
      for (const mode of ["backward", "jump", "reload"]) {
        const other = rec.modes[mode];
        const d = await pixelDiff(ref.dataUrl, other.dataUrl, true);
        const stateDiffs = ref.state && other.state ? stateDiff(ref.state, other.state) : [];
        const mismatch = d.changedPct > thresholdPct || stateDiffs.length > 0;
        const cmp = { changedPct: d.changedPct, stateDiffKeys: stateDiffs, match: !mismatch };
        if (d.error) cmp.error = d.error;
        if (mismatch && d.diffUrl) {
          const diffFile = `d${idx}-${slug(t.label)}-forward-vs-${mode}-diff.png`;
          await writeFile(join(outDir, diffFile), Buffer.from(d.diffUrl.split(",")[1], "base64"));
          cmp.diff = diffFile;
        }
        rec.comparisons[mode] = cmp;
        if (mismatch) {
          rec.match = false;
          report.findings.push(
            `depth ${t.label}: forward vs ${mode}: ${d.changedPct}% of pixels differ (limit ${thresholdPct}%)` +
              (stateDiffs.length ? `; state keys differ: ${stateDiffs.join(", ")}` : ""),
          );
        }
        console.log(
          `  forward vs ${mode.padEnd(8)} ${String(d.changedPct).padStart(6)}% pixels differ` +
            (stateDiffs.length ? `, state keys: ${stateDiffs.join(", ")}` : "") +
            (mismatch ? "  MISMATCH" + (cmp.diff ? ` (${cmp.diff})` : "") : "  ok"),
        );
      }
      if (!rec.modes.forward.state) rec.stateProbe = "window.__scene.state not defined; pixels only";
      for (const m of Object.values(rec.modes)) delete m.dataUrl;
    }
  } finally {
    await context?.close().catch(() => {});
    await decoderContext?.close().catch(() => {});
    try {
      await browser?.close();
    } catch (err) {
      console.warn(`browser close failed: ${err.message}`);
    }
  }
  return report;
}

let report = null;
let exitCode = 0;
try {
  report = await run();
  await writeFile(join(outDir, "signature.json"), JSON.stringify(report, null, 2));
  console.log("");
  if (report.depths.some((d) => d.modes.forward && !d.modes.forward.state)) {
    console.log("note: window.__scene.state is not defined, so only pixels were compared.");
  }
  if (report.findings.length) {
    for (const f of report.findings) console.log(`FINDING: ${f}`);
    exitCode = 1;
  } else {
    console.log(`All ${report.depths.length} depth(s) match in every mode and settle.`);
  }
  console.log(`Wrote ${join(outDir, "signature.json")}`);
} catch (err) {
  console.error(`\nscroll-signature failed: ${err.message}`);
  if (!err.setup) console.error("Check that the URL is reachable and the browser is installed.");
  exitCode = 3;
}
process.exitCode = exitCode;

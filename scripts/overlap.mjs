#!/usr/bin/env node
/*
 * overlap.mjs: check that copy does not sit on the subject of an image.
 *
 * Markup contract. Each section that has a subject image carries:
 *   data-obj="x0,y0,x1,y1" on the section: the subject's box in percent of the
 *                          image frame (left, top, right, bottom; 0 to 100)
 *   .frame or [data-frame] inside the section: the image frame
 *   .copy or [data-copy]   inside the section: the text block
 * Sections without data-obj are not checked. A data-obj section is skipped, and
 * the skip is printed, when it has no frame or no copy, when data-obj is not four
 * numbers with 0 <= x0 < x1 <= 100 and 0 <= y0 < y1 <= 100, or when the frame or
 * copy is not rendered (zero size) at that viewport size.
 *
 * Usage (run from the project root, where Playwright is installed):
 *   npm i -D playwright
 *   npx playwright install chromium
 *   node <skill-dir>/scripts/overlap.mjs <url> [--sizes=1280x720,1366x768,1440x900,1920x1080,2000x815] [--wait=4500]
 *
 * Playwright is resolved from the current working directory, so the script can
 * live in the skill folder. Alternatively, copy it into the project.
 *
 * Exit codes:
 *   0  every section was checked, and none overlaps
 *   1  at least one overlap found (skipped sections are still listed)
 *   2  incomplete check: no [data-obj] sections found, or one or more skipped
 *   3  setup error: Playwright missing, browser launch failed, bad arguments, or
 *      the page failed to load (anything found before the error is still printed)
 *
 * --wait: milliseconds after load, for loaders and intros. The default is 4500,
 * as in screenshot.mjs. Each section then gets 600 ms after it is scrolled into view.
 * Sections are addressed by index, so the page's element ids are not changed.
 * Smooth-scroll libraries can intercept scrollIntoView; if a section never comes
 * into view, check the screenshots instead of trusting the numbers.
 */

import { createRequire } from "node:module";
import { join } from "node:path";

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

const DEFAULT_SIZES = "1280x720,1366x768,1440x900,1920x1080,2000x815";
const SETTLE_MS = 600;

const args = process.argv.slice(2);
const USAGE = "Usage: node <skill-dir>/scripts/overlap.mjs <url> [--sizes=WxH,...] [--wait=4500]";
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));
const url = positional[0];
// Reject anything else, so a typo such as "--wait 9000" can't silently run with the defaults.
const badFlag = flags.find((f) => !/^--(sizes|wait)=.+$/.test(f));
if (!url || positional.length > 1 || badFlag) {
  if (badFlag) console.error(`Unknown or empty flag: ${badFlag}. Use --sizes=WxH,... and --wait=ms.`);
  if (positional.length > 1) console.error(`Unexpected argument: ${positional[1]}. Use the --flag=value form.`);
  console.error(USAGE);
  process.exit(3);
}

const sizesFlag = flags.find((f) => f.startsWith("--sizes="));
const sizes = (sizesFlag ? sizesFlag.split("=")[1] : DEFAULT_SIZES).split(",").map((s) => {
  const m = /^(\d+)x(\d+)$/.exec(s.trim());
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
});
if (sizes.some((s) => !s)) {
  console.error("--sizes must be a comma-separated list like 1280x720,1920x1080");
  process.exit(3);
}

const waitFlag = flags.find((f) => f.startsWith("--wait="));
const waitMs = waitFlag ? Number(waitFlag.split("=")[1]) : 4500;
if (!Number.isFinite(waitMs) || waitMs < 0) {
  console.error("--wait must be a non-negative number of milliseconds");
  process.exit(3);
}

const playwright = await loadPlaywright();
if (!playwright) {
  console.error(INSTALL_HELP);
  process.exit(3);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page, for the section at index i. Returns { skip } or { area }.
function measure(i) {
  const el = document.querySelectorAll("[data-obj]")[i];
  const frame = el.querySelector("[data-frame], .frame");
  const copy = el.querySelector("[data-copy], .copy");
  if (!frame) return { skip: "no .frame or [data-frame] element" };
  if (!copy) return { skip: "no .copy or [data-copy] element" };
  const raw = el.getAttribute("data-obj") || "";
  const box = raw.split(",").map(Number);
  if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) {
    return { skip: `data-obj is not four numbers: "${raw}"` };
  }
  const [x0, y0, x1, y1] = box;
  if (!(x0 >= 0 && x0 < x1 && x1 <= 100 && y0 >= 0 && y0 < y1 && y1 <= 100)) {
    return { skip: `data-obj is out of range or reversed (need 0 <= x0 < x1 <= 100 and 0 <= y0 < y1 <= 100): "${raw}"` };
  }
  const fr = frame.getBoundingClientRect();
  const c = copy.getBoundingClientRect();
  // A hidden section measures as zeros and would always look clean, so it is not "checked".
  if (fr.width === 0 || fr.height === 0) return { skip: "frame is not rendered at this size" };
  if (c.width === 0 || c.height === 0) return { skip: "copy is not rendered at this size" };
  const subject = {
    l: fr.left + (fr.width * x0) / 100,
    r: fr.left + (fr.width * x1) / 100,
    t: fr.top + (fr.height * y0) / 100,
    b: fr.top + (fr.height * y1) / 100,
  };
  const ox = Math.max(0, Math.min(c.right, subject.r) - Math.max(c.left, subject.l));
  const oy = Math.max(0, Math.min(c.bottom, subject.b) - Math.max(c.top, subject.t));
  return { area: Math.round(ox * oy) };
}

const overlaps = [];
const skips = [];
let checked = 0;
let found = 0;
let browser = null;
let launched = false;
let setupError = null;

try {
  browser = await playwright.chromium.launch({ headless: true });
  launched = true;
  for (const { width, height } of sizes) {
    const label = `${width}x${height}`;
    const context = await browser.newContext({ viewport: { width, height } });
    try {
      const page = await context.newPage();
      await page.goto(url, { waitUntil: "load" });
      await sleep(waitMs); // loaders, fonts, and intro animations
      const count = await page.$$eval("[data-obj]", (els) => els.length);
      found = Math.max(found, count);
      let sizeChecked = 0;
      for (let i = 0; i < count; i++) {
        const where = `${label} section ${i + 1}`;
        await page.evaluate(
          (idx) => document.querySelectorAll("[data-obj]")[idx].scrollIntoView({ block: "center", behavior: "instant" }),
          i,
        );
        await sleep(SETTLE_MS);
        const r = await page.evaluate(measure, i);
        if (r.skip) {
          skips.push(`${where}: skipped, ${r.skip}`);
        } else {
          sizeChecked++;
          if (r.area > 0) overlaps.push(`${where}: subject overlaps copy by ${r.area} px²`);
        }
      }
      checked += sizeChecked;
      console.log(`${label}: checked ${sizeChecked} of ${count} section(s)`);
    } finally {
      await context.close().catch(() => {});
    }
  }
} catch (err) {
  setupError = err;
} finally {
  try {
    await browser?.close();
  } catch (err) {
    console.warn(`browser close failed: ${err.message}`);
  }
}

let exitCode = 0;
// Print what was found before any error, so a failure at a later size doesn't hide it.
for (const line of overlaps) console.log(`OVERLAP ${line}`);
for (const line of skips) console.warn(`SKIPPED ${line}`);
if (setupError) {
  console.error(`overlap check failed: ${setupError.message}`);
  if (!launched) console.error("The browser did not start. Try: npx playwright install chromium");
  else console.error("The page failed to load or measure. Check that the URL is reachable.");
  exitCode = 3;
} else {
  if (overlaps.length) {
    console.log(`${overlaps.length} overlap(s) in ${checked} section check(s).`);
    exitCode = 1;
  } else if (found === 0) {
    console.error(
      `No [data-obj] sections found at ${url}. Mark each image-and-copy section as described in references/critique.md ("Overlap check"). Incomplete check.`,
    );
    exitCode = 2;
  } else if (skips.length) {
    console.error(`${skips.length} section(s) skipped, so the check is incomplete. Add the missing elements.`);
    exitCode = 2;
  } else {
    console.log(`Sections checked: ${checked}. no overlaps`);
  }
}
process.exitCode = exitCode;

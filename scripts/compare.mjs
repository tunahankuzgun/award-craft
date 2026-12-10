#!/usr/bin/env node
/*
 * compare.mjs: render an options sheet, so taste choices can be judged by eye.
 *
 * Purpose: type, wordmarks, hover styles and entrances are hard to choose from
 * words. Put the candidates side by side in one image and let the owner pick.
 * Rules for a good sheet:
 *   - On an existing site, always include the CURRENT option as one cell.
 *   - Label every cell with a letter (A, B, C...) and a short name.
 *   - Show real content (the real name, a real heading), at the real size.
 *   - Change one thing between cells, so the difference is the choice.
 *
 * Usage (run from the project root, where Playwright is installed):
 *   npm i -D playwright
 *   npx playwright install chromium
 *   node <skill-dir>/scripts/compare.mjs --init <dir>
 *   node <skill-dir>/scripts/compare.mjs <sheet.html | folder> [out.png] [--width=1600] [--wait=2500]
 *
 * --init <dir>   Writes a starter <dir>/options.html: a labelled grid with CSS
 *                variables for ground, ink and accent, a commented web font link,
 *                a commented local @font-face, and cells sized for display type.
 *                It never overwrites an existing options.html. Edit it, then render.
 * <sheet.html>   Rendered as a full-page PNG. Default output: next to the HTML file,
 *                same name with .png.
 * <folder>       Every *.html file in it (sorted by name) is rendered on its own,
 *                then all are tiled into one sheet, labelled A, B, C... with the file
 *                name. Default output: <folder>/sheet.png.
 * --width        Viewport width in px. The default is 1600.
 * --wait         Milliseconds to wait after load, on top of document.fonts.ready,
 *                for web fonts and animations. The default is 2500.
 *
 * Playwright is resolved from the current working directory, so the script can
 * live in the skill folder. Opens nothing automatically; prints the output path.
 * Show hover or entrance options as static frames (for example the end state, plus a
 * hovered copy forced with a class), or send a short screen recording instead.
 */

import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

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
  "Usage: node <skill-dir>/scripts/compare.mjs <sheet.html | folder> [out.png] [--width=1600] [--wait=2500]\n" +
  "       node <skill-dir>/scripts/compare.mjs --init <dir>";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const STARTER = `<!doctype html>
<!--
  Options sheet. One cell per choice. Rules:
  - Label every cell with a letter and a short name.
  - On an existing site, one cell must be the CURRENT option.
  - Use the real text (name, heading) at the real size. Change one thing per cell.
  Render:  node <skill-dir>/scripts/compare.mjs <this-folder>/options.html
-->
<html lang="en">
<head>
<meta charset="utf-8">
<title>Options</title>

<!-- Web font example (uncomment, and change the family):
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,700&display=swap" rel="stylesheet">
-->

<style>
  /* Local font example (uncomment; the path is relative to this file):
  @font-face {
    font-family: "Current Display";
    src: url("./fonts/current-display.woff2") format("woff2");
    font-weight: 400;
    font-display: block;
  }
  */

  :root {
    --color-ground: #0e0f12;
    --color-ink: #f2efe8;
    --color-ink-quiet: #9a9890;
    --color-signal: #d94a38;
    --line: rgba(242, 239, 232, 0.14);
    --font-a: Georgia, "Times New Roman", serif;   /* A: current */
    --font-b: system-ui, sans-serif;                /* B */
    --font-c: ui-monospace, "SFMono-Regular", Menlo, monospace; /* C */
    --font-d: "Courier New", monospace;             /* D */
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px;
    background: var(--color-ground);
    color: var(--color-ink);
    font: 16px/1.4 system-ui, sans-serif;
  }
  h1 { margin: 0 0 24px; font-size: 14px; font-weight: 500; color: var(--color-ink-quiet); letter-spacing: 0.04em; }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1px;
    background: var(--line);
    border: 1px solid var(--line);
  }
  .cell {
    background: var(--color-ground);
    padding: 28px 32px 36px;
    min-height: 260px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 24px;
  }
  .label { font: 500 13px/1.3 system-ui, sans-serif; color: var(--color-ink-quiet); }
  .label b { color: var(--color-signal); font-weight: 700; margin-right: 8px; }

  /* Display type sample: sized as on the real page. */
  .display { font-size: clamp(48px, 7vw, 104px); line-height: 1.02; letter-spacing: -0.01em; margin: 0; overflow-wrap: anywhere; }
  .small { font-size: 18px; color: var(--color-ink-quiet); margin: 0; }

  .a .display { font-family: var(--font-a); }
  .b .display { font-family: var(--font-b); font-weight: 600; }
  .c .display { font-family: var(--font-c); font-size: clamp(40px, 5.5vw, 84px); }
  .d .display { font-family: var(--font-d); font-size: clamp(40px, 5.5vw, 84px); }
</style>
</head>
<body>
<h1>OPTIONS: pick one letter</h1>
<div class="grid">

  <div class="cell a">
    <div class="label"><b>A</b>Current</div>
    <p class="display">Kestle Night Ferry</p>
    <p class="small">Crossings after dark, every hour.</p>
  </div>

  <div class="cell b">
    <div class="label"><b>B</b>Option name</div>
    <p class="display">Kestle Night Ferry</p>
    <p class="small">Crossings after dark, every hour.</p>
  </div>

  <div class="cell c">
    <div class="label"><b>C</b>Option name</div>
    <p class="display">Kestle Night Ferry</p>
    <p class="small">Crossings after dark, every hour.</p>
  </div>

  <div class="cell d">
    <div class="label"><b>D</b>Option name</div>
    <p class="display">Kestle Night Ferry</p>
    <p class="small">Crossings after dark, every hour.</p>
  </div>

</div>
</body>
</html>
`;

// Wait for fonts, then the extra --wait time.
async function settle(page, waitMs) {
  await page.evaluate(() => document.fonts.ready);
  await sleep(waitMs);
  await page.evaluate(() => document.fonts.ready); // fonts requested during the wait
}

async function renderFile(browser, file, width, waitMs, outPath, cellMode) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  try {
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()}`));
    await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
    await settle(page, waitMs);
    const shot = await page.screenshot({ path: cellMode ? undefined : outPath, fullPage: true });
    return { shot, problems };
  } finally {
    await context.close().catch(() => {});
  }
}

async function main() {
  // --init
  if (flags.includes("--init")) {
    const dir = positional[0];
    if (!dir) {
      console.error(USAGE);
      process.exit(1);
    }
    const target = join(resolve(dir), "options.html");
    await mkdir(resolve(dir), { recursive: true });
    try {
      await stat(target);
      console.error(`${target} already exists; not overwriting. Edit it, or pick another folder.`);
      process.exit(1);
    } catch {
      /* does not exist: good */
    }
    await writeFile(target, STARTER);
    console.log(`Wrote ${target}`);
    console.log(`Edit it, then render: node <skill-dir>/scripts/compare.mjs "${target}"`);
    return;
  }

  const input = positional[0];
  if (!input) {
    console.error(USAGE);
    process.exit(1);
  }
  const widthFlag = flags.find((f) => f.startsWith("--width="));
  const width = widthFlag ? Number(widthFlag.split("=")[1]) : 1600;
  const waitFlag = flags.find((f) => f.startsWith("--wait="));
  const waitMs = waitFlag ? Number(waitFlag.split("=")[1]) : 2500;
  if (!Number.isFinite(width) || width < 200) {
    console.error("--width must be a number of pixels, at least 200");
    process.exit(1);
  }
  if (!Number.isFinite(waitMs) || waitMs < 0) {
    console.error("--wait must be a non-negative number of milliseconds");
    process.exit(1);
  }

  const inputPath = resolve(input);
  let info;
  try {
    info = await stat(inputPath);
  } catch {
    console.error(`Not found: ${inputPath}`);
    process.exit(1);
  }

  let files = [inputPath];
  let outPath;
  if (info.isDirectory()) {
    files = (await readdir(inputPath))
      .filter((f) => extname(f).toLowerCase() === ".html")
      .sort()
      .map((f) => join(inputPath, f));
    if (files.length === 0) {
      console.error(`No .html files in ${inputPath}`);
      process.exit(1);
    }
    outPath = resolve(positional[1] ?? join(inputPath, "sheet.png"));
  } else {
    outPath = resolve(positional[1] ?? inputPath.replace(/\.[^./\\]+$/, "") + ".png");
  }

  const playwright = await loadPlaywright();
  if (!playwright) {
    console.error(INSTALL_HELP);
    process.exit(1);
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true });
  } catch (err) {
    console.error(`browser launch failed: ${err.message}\nTry: npx playwright install chromium`);
    process.exit(1);
  }

  let exitCode = 0;
  let renderedCellWidth = width;
  try {
    await mkdir(resolve(outPath, ".."), { recursive: true });
    if (!info.isDirectory()) {
      const { problems } = await renderFile(browser, files[0], width, waitMs, outPath, false);
      for (const p of problems) console.warn(`WARNING: ${p}`);
    } else {
      // Render each snippet on its own, then tile them with letter labels.
      const cols = files.length === 1 ? 1 : 2;
      const cellWidth = Math.floor(width / cols);
      renderedCellWidth = cellWidth;
      const cells = [];
      for (const [i, f] of files.entries()) {
        const { shot, problems } = await renderFile(browser, f, cellWidth, waitMs, null, true);
        for (const p of problems) console.warn(`WARNING: ${basename(f)}: ${p}`);
        cells.push({ letter: String.fromCharCode(65 + (i % 26)), name: basename(f), data: shot.toString("base64") });
      }
      const html = `<!doctype html><meta charset="utf-8"><style>
        body{margin:0;background:#222;font:600 14px system-ui,sans-serif;color:#fff}
        .g{display:grid;grid-template-columns:repeat(${cols},${cellWidth}px);gap:12px;padding:12px}
        .c{background:#000}.l{padding:8px 12px;background:#111}.l b{color:#ffb020;margin-right:8px}
        img{display:block;width:${cellWidth}px}
      </style><div class="g">${cells
        .map((c) => `<div class="c"><div class="l"><b>${c.letter}</b>${escapeHtml(c.name)}</div><img alt="" src="data:image/png;base64,${c.data}"></div>`)
        .join("")}</div>`;
      const context = await browser.newContext({ viewport: { width: cellWidth * cols + 12 * (cols + 1), height: 900 } });
      try {
        const page = await context.newPage();
        await page.setContent(html, { waitUntil: "load" });
        await page.screenshot({ path: outPath, fullPage: true });
      } finally {
        await context.close().catch(() => {});
      }
    }
    console.log(
      info.isDirectory()
        ? `Rendered ${files.length} file${files.length === 1 ? "" : "s"}, each cell ${renderedCellWidth}px wide (sheet viewport ${width}px).`
        : `Rendered 1 file at ${width}px wide.`,
    );
    console.log(`Wrote ${outPath}`);
  } catch (err) {
    console.error(`compare failed: ${err?.message ?? err}`);
    exitCode = 1;
  } finally {
    try {
      await browser.close();
    } catch (err) {
      console.warn(`browser close failed: ${err.message}`);
    }
  }
  if (exitCode) process.exitCode = exitCode;
}

await main();

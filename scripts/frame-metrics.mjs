#!/usr/bin/env node
/*
 * frame-metrics.mjs: measure a canvas scene's rendering behavior and image quality.
 *
 * Usage (run from the project root, where Playwright is installed):
 *   npm i -D playwright
 *   npx playwright install chromium        # add firefox webkit to check other engines
 *   node <skill-dir>/scripts/frame-metrics.mjs <url> [--selector=canvas] [--sizes=1440x900,390x844]
 *     [--wait=4500] [--out=./screenshots/metrics] [--rest=1000] [--browser=chromium|firefox|webkit]
 *     [--regions=name:x0,y0,x1,y1;...] [--time=1] [--ablate] [--flicker]
 *
 * Playwright is resolved from the current working directory, so the script can
 * live in the skill folder. Alternatively, copy it into the project.
 *
 * Sizes are WxH, or WxH@ratio for a device pixel ratio (default 1). One extra
 * size, 390x844@3, is added unless the list already has a ratio above 2. It
 * catches a missing pixel ratio cap.
 *
 * A. Rendering behavior (WebGL and WebGL2 canvases). An init script wraps the draw
 *    methods on both context prototypes (drawArrays, drawElements, the instanced
 *    and range variants, and the WEBGL_multi_draw methods) and counts calls.
 *    Draws from an OffscreenCanvas in a worker are not seen.
 *    - Rest check: after the wait (and the scene's `ready`), it counts draw calls
 *      for --rest ms with no input. A scene that renders on demand reports 0.
 *      "Frames with draws" counts animation frames that drew at least once.
 *    - Pixel ratio: canvas.width / canvas.clientWidth, next to devicePixelRatio.
 *    - Frame timing: requestAnimationFrame intervals for about 2 s while the page
 *      scrolls back and forth by small window.scrollBy steps, within SCROLL_SPAN_PX
 *      of the start, so the canvas stays in view. Median, 95th percentile, and long
 *      frames (over LONG_FRAME_MS). Headless timing is indicative only. It is not
 *      a device test, and software GL is slower than a phone's GPU. Long frames
 *      alone are a note; they become a warning only when the median is also slow.
 *    - After the sample, the scroll position is restored and the script waits
 *      until the scene stops drawing (QUIET_MS), so a damped camera has come to
 *      rest before any capture.
 *
 * B. Image statistics on the composed page. A viewport screenshot (PNG) is decoded
 *    in a blank page (<img> into a 2D canvas, getImageData), so the numbers include
 *    DOM overlays and CSS on top of the canvas. The region is the target canvas's box
 *    intersected with the viewport. --regions adds named boxes, in percent of that
 *    box: name:x0,y0,x1,y1 separated by semicolons. Per region:
 *    - Luminance is relative luminance from sRGB-decoded channels: each 8-bit value
 *      is decoded to linear light, then weighted 0.2126 R + 0.7152 G + 0.0722 B.
 *      Percentiles p1, p5, p50, p95, p99 are in linear light (0 to 1).
 *    - Tonal range in stops: log2(p99 / p1). Both are floored at one 8-bit step
 *      above black, so a pure black p1 does not divide by zero.
 *    - Clipped highlights: share of pixels with any channel >= 254. A saturated
 *      brand color can raise it, so check the crop.
 *    - Crushed shadows: share of pixels with luminance below SHADOW_FLOOR.
 *    - Local contrast: standard deviation of display-encoded luminance in 8x8
 *      blocks. Reported as the median over blocks that are not flat, plus the
 *      share of flat blocks, so a plain background does not pull it to zero.
 *      When almost every block is flat and the tonal range is zero, the canvas
 *      box is one flat tone: the canvas is hidden behind a page background, or
 *      it draws nothing. That is a warning.
 *    - Mean saturation: mean of (max - min) / max per pixel (HSV saturation).
 *    - Banding: a heuristic. The share of pixels that sit in long horizontal runs
 *      (BAND_MIN_RUN_CSS_PX CSS pixels or more, so results compare across pixel
 *      ratios) of identical 8-bit values, flanked on
 *      both sides by a 1 to BAND_STEP level step: the signature of a smooth
 *      gradient quantized to few levels. A full-width run counts when the row above
 *      or below differs by one such step. Dither and grain break runs.
 *
 * C. Optional scene hook for deterministic captures. If the page defines
 *    window.__scene, the script uses it. Every member is optional:
 *      ready               a Promise, awaited (up to READY_TIMEOUT_MS) before measuring
 *      freeze(timeSeconds) stop time-based animation and render that time. Called
 *                          before the screenshots, so captures repeat.
 *      layers              array of layer names
 *      setLayer(name, on)  show or hide a layer and render. With --ablate, each layer
 *                          is turned off once and the metric deltas are reported.
 *      nudge(dxPx, dyPx)   shift the camera by a fraction of a pixel (relative to the
 *                          current offset) and render. With --flicker, the script
 *                          captures before and after a nudge of FLICKER_NUDGE_PX and
 *                          reports the share of pixels whose luminance changed by more
 *                          than PIXEL_CHANGE_DELTA, plus a difference image. Edges move
 *                          a little by design. Shimmer and z-fighting show up as
 *                          speckle away from edges. Then it nudges back.
 *    Ship the hook only in development or behind a query flag such as ?debug.
 *    Without it, section C is skipped with a note, and A and B still run.
 *
 * Output: metrics.json in --out (all numbers, warnings, skipped items) and the
 * screenshots used. Exit codes:
 *   0  measured, no warnings
 *   1  measured, with warnings (rest draws, pixel ratio over limit, clipped
 *      highlights over limit, slow frames, a flat canvas, a size not measured,
 *      hook problems)
 *   2  nothing to measure: no canvas matched, or no WebGL context, at any size
 *   3  setup error: Playwright missing, browser launch failed, bad arguments, or
 *      the page failed to load
 *
 * --wait: milliseconds after load, for loaders and intros. The default is 4500, as in
 * screenshot.mjs. --time: the time in seconds passed to freeze (default 1).
 * Firefox does not support isMobile or hasTouch; those options are dropped there.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

// Thresholds. These are starting points, not standards. Tune them for the brief.
const PIXEL_RATIO_LIMIT = 2; // warn when canvas.width / clientWidth is above this
const CLIPPED_LIMIT_PCT = 3; // warn when more than this share of pixels has a channel >= 254
const LONG_FRAME_MS = 50; // a frame interval above this is a long frame
const LONG_FRAMES_LIMIT = 2; // more long frames than this in a ~2 s sample is noted
const SLOW_MEDIAN_MS = 25; // warn about frame timing only when the median is also above this
const SHADOW_FLOOR = 0.002; // linear luminance, about 8-bit value 6; below it is crushed
const BAND_MIN_RUN_CSS_PX = 24; // shortest run of identical values that can count as a band, in CSS px
const FLAT_BLOCK_STD = 1 / 255; // an 8x8 block with less variation than this is flat
const FLAT_CANVAS_PCT = 95; // with zero tonal range, warn when this share of the canvas box is flat (text on top breaks the rest)
const BAND_STEP = 2; // a band edge is a step of 1 to this many levels
const PIXEL_CHANGE_DELTA = 0.04; // change in display-encoded luminance (0 to 1) that counts as changed
const FLICKER_NUDGE_PX = 0.5; // camera shift for --flicker
const ABLATE_NEGLIGIBLE_PCT = 0.5; // a layer that changes fewer pixels than this is flagged in the notes
const READY_TIMEOUT_MS = 10000;
const FRAME_SAMPLE_MS = 2000;
const SCROLL_STEP_PX = 6; // per animation frame during the timing sample
const SCROLL_SPAN_PX = 120; // the sample scrolls back and forth within this distance of the start
const QUIET_MS = 300; // the scene counts as at rest after this long with no draw calls
const QUIET_CAP_MS = 4000; // give up waiting for rest after this long
const FREEZE_CHECK_MS = 300; // draws counted after freeze, to confirm it stopped the loop
const SETTLE_MS = 250; // after a hook call that renders
const MOBILE_MAX_WIDTH = 600; // sizes this narrow use mobile emulation
const DEFAULT_SIZES = "1440x900,390x844";
const EXTRA_SIZE = { width: 390, height: 844, dpr: 3 };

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
  "Usage: node <skill-dir>/scripts/frame-metrics.mjs <url> [--selector=canvas] [--sizes=WxH[@dpr],...] [--wait=4500] " +
  "[--out=./screenshots/metrics] [--rest=1000] [--browser=chromium|firefox|webkit] [--regions=name:x0,y0,x1,y1;...] " +
  "[--time=1] [--ablate] [--flicker]";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const positional = args.filter((a) => !a.startsWith("--"));
const url = positional[0];
// Reject anything else, so a typo such as "--wait 9000" can't silently run with the defaults.
const badFlag = flags.find(
  (f) => !/^--(selector|sizes|wait|out|rest|browser|regions|time)=.+$/.test(f) && f !== "--ablate" && f !== "--flicker",
);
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
const fail = (msg) => {
  console.error(msg);
  process.exit(3);
};

const selector = flagValue("selector") ?? "canvas";
const outDir = resolve(flagValue("out") ?? "./screenshots/metrics");
const waitMs = flagValue("wait") !== null ? Number(flagValue("wait")) : 4500;
const restMs = flagValue("rest") !== null ? Number(flagValue("rest")) : 1000;
const freezeTime = flagValue("time") !== null ? Number(flagValue("time")) : 1;
const browserName = flagValue("browser") ?? "chromium";
const doAblate = flags.includes("--ablate");
const doFlicker = flags.includes("--flicker");
if (!Number.isFinite(waitMs) || waitMs < 0) fail("--wait must be a non-negative number of milliseconds");
if (!Number.isFinite(restMs) || restMs <= 0) fail("--rest must be a positive number of milliseconds");
if (!Number.isFinite(freezeTime) || freezeTime < 0) fail("--time must be a non-negative number of seconds");
if (!ENGINES.includes(browserName)) fail(`--browser must be one of: ${ENGINES.join(", ")}`);

const sizes = (flagValue("sizes") ?? DEFAULT_SIZES).split(",").map((s) => {
  const m = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(s.trim());
  return m ? { width: Number(m[1]), height: Number(m[2]), dpr: m[3] ? Number(m[3]) : 1 } : null;
});
if (sizes.some((s) => !s || s.width < 1 || s.height < 1 || s.dpr <= 0)) {
  fail("--sizes must be a comma-separated list like 1440x900,390x844 or 390x844@3");
}
if (!sizes.some((s) => s.dpr > PIXEL_RATIO_LIMIT)) sizes.push({ ...EXTRA_SIZE });

const regionSpecs = [{ name: "canvas", x0: 0, y0: 0, x1: 100, y1: 100 }];
if (flagValue("regions")) {
  for (const part of flagValue("regions").split(";").filter(Boolean)) {
    const m = /^([\w-]+):(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/.exec(part.trim());
    if (!m) fail(`--regions item "${part}" is not name:x0,y0,x1,y1 (percent of the canvas box)`);
    const [x0, y0, x1, y1] = m.slice(2).map(Number);
    if (!(x0 >= 0 && x0 < x1 && x1 <= 100 && y0 >= 0 && y0 < y1 && y1 <= 100)) {
      fail(`--regions "${m[1]}" is out of range or reversed (need 0 <= x0 < x1 <= 100 and 0 <= y0 < y1 <= 100)`);
    }
    if (regionSpecs.some((r) => r.name === m[1])) fail(`--regions name "${m[1]}" is used twice ("canvas" is the full box)`);
    regionSpecs.push({ name: m[1], x0, y0, x1, y1 });
  }
}

const playwright = await loadPlaywright();
if (!playwright) {
  console.error(INSTALL_HELP);
  process.exit(3);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- code that runs in the page ----------
// These functions are serialized into the browser. They must not use outer variables.

// Init script: runs before page scripts. Counts draw calls, marks WebGL canvases.
function installProbe() {
  if (window.__fm) return;
  const fm = (window.__fm = { total: 0, frames: 0, lastKey: null, inRaf: false, ts: 0 });
  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    typeof cb !== "function"
      ? origRaf(cb)
      : origRaf((ts) => {
          const prev = [fm.inRaf, fm.ts];
          fm.inRaf = true;
          fm.ts = ts;
          try {
            cb(ts);
          } finally {
            fm.inRaf = prev[0];
            fm.ts = prev[1];
          }
        });
  // One "frame" is one rAF timestamp. A draw outside rAF (an event handler) is keyed by its millisecond.
  const count = (gl) => {
    const key = fm.inRaf ? "r" + fm.ts : "t" + Math.floor(performance.now());
    fm.total++;
    if (key !== fm.lastKey) {
      fm.lastKey = key;
      fm.frames++;
    }
    const c = gl && gl.canvas;
    if (c && typeof c === "object") {
      c.__fmDraws = (c.__fmDraws || 0) + 1;
      if (c.__fmKey !== key) {
        c.__fmKey = key;
        c.__fmFrames = (c.__fmFrames || 0) + 1;
      }
    }
  };
  const wrap = (proto, names, glOf) => {
    for (const name of names) {
      const orig = proto[name];
      if (typeof orig !== "function") continue;
      proto[name] = function (...a) {
        count(glOf(this));
        return orig.apply(this, a);
      };
    }
  };
  const DRAWS = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"];
  if (window.WebGLRenderingContext) wrap(WebGLRenderingContext.prototype, DRAWS, (t) => t);
  if (window.WebGL2RenderingContext) wrap(WebGL2RenderingContext.prototype, DRAWS, (t) => t);
  // Multi-draw lives on the extension object. Wrap its prototype once, and remember the context.
  const MULTI = [
    "multiDrawArraysWEBGL",
    "multiDrawElementsWEBGL",
    "multiDrawArraysInstancedWEBGL",
    "multiDrawElementsInstancedWEBGL",
  ];
  let multiDone = false;
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!P) continue;
    const origGet = P.prototype.getExtension;
    P.prototype.getExtension = function (name) {
      const ext = origGet.call(this, name);
      if (ext && name === "WEBGL_multi_draw") {
        ext.__fmGl = this;
        if (!multiDone) {
          multiDone = true;
          wrap(Object.getPrototypeOf(ext), MULTI, (t) => t.__fmGl);
        }
      }
      return ext;
    };
  }
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = origGetContext.call(this, type, ...rest);
    if (ctx && /webgl/i.test(String(type))) {
      this.__fmGl = window.WebGL2RenderingContext && ctx instanceof WebGL2RenderingContext ? "webgl2" : "webgl";
    }
    return ctx;
  };
  fm.find = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return { el: null, canvas: null };
    return { el, canvas: el.tagName === "CANVAS" ? el : el.querySelector("canvas") };
  };
}

// Finds the target and reports what it is.
function probeTarget(sel) {
  const { el, canvas } = window.__fm.find(sel);
  const glCanvases = [...document.querySelectorAll("canvas")].filter((c) => c.__fmGl).length;
  if (!el) return { matched: false, canvasCount: document.querySelectorAll("canvas").length, glCanvases };
  if (!canvas) return { matched: true, canvas: false, glCanvases };
  const id = canvas.id ? `#${canvas.id}` : "";
  return { matched: true, canvas: true, gl: canvas.__fmGl || null, glCanvases, name: `canvas${id}` };
}

function readCounters(sel) {
  const fm = window.__fm;
  const { canvas } = fm.find(sel);
  return {
    total: fm.total,
    frames: fm.frames,
    canvasDraws: canvas ? canvas.__fmDraws || 0 : 0,
    canvasFrames: canvas ? canvas.__fmFrames || 0 : 0,
  };
}

function readRatio(sel) {
  const { canvas } = window.__fm.find(sel);
  const r = canvas.getBoundingClientRect();
  const cssW = canvas.clientWidth || r.width;
  return {
    backingWidth: canvas.width,
    backingHeight: canvas.height,
    cssWidth: Math.round(cssW * 100) / 100,
    ratio: cssW > 0 ? Math.round((canvas.width / cssW) * 1000) / 1000 : null,
    devicePixelRatio: window.devicePixelRatio,
    rect: { left: r.left, top: r.top, width: r.width, height: r.height },
    viewport: { w: window.innerWidth, h: window.innerHeight },
  };
}

// Brings the canvas into view when less than half of it is visible.
function ensureVisible(sel) {
  const { canvas } = window.__fm.find(sel);
  const r = canvas.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const ix = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
  const iy = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
  const moved = r.width * r.height === 0 || ix * iy < 0.5 * r.width * r.height;
  if (moved) canvas.scrollIntoView({ block: "center", behavior: "instant" });
  return moved;
}

// Scrolls in small steps, one per animation frame, and records the frame timestamps.
function sampleFrames({ durationMs, step, span }) {
  return new Promise((done) => {
    const fm = window.__fm;
    const startTotal = fm.total;
    const startFrames = fm.frames;
    const ts = [];
    const y0 = window.scrollY;
    let dir = 1;
    let scrollable = false;
    const tick = (t) => {
      ts.push(t);
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (maxY > 0) {
        scrollable = true;
        // Turn at the end of the span or the page, so a canvas in the flow stays in view.
        if (Math.abs(window.scrollY + dir * step - y0) > span) dir = -dir;
        const before = window.scrollY;
        window.scrollBy({ top: dir * step, behavior: "instant" });
        if (window.scrollY === before) dir = -dir;
      }
      if (t - ts[0] < durationMs) requestAnimationFrame(tick);
      else done({ timestamps: ts, scrollable, calls: fm.total - startTotal, framesWithDraws: fm.frames - startFrames });
    };
    requestAnimationFrame(tick);
  });
}

async function waitReady(ms) {
  const s = window.__scene;
  if (!s || !s.ready) return "none";
  try {
    return await Promise.race([
      Promise.resolve(s.ready).then(() => "ready"),
      new Promise((r) => setTimeout(() => r("timeout"), ms)),
    ]);
  } catch (e) {
    return "error: " + (e && e.message ? e.message : e);
  }
}

function probeScene() {
  const s = window.__scene;
  if (!s) return null;
  return {
    ready: !!s.ready,
    freeze: typeof s.freeze === "function",
    layers: Array.isArray(s.layers) ? s.layers.map(String) : null,
    setLayer: typeof s.setLayer === "function",
    nudge: typeof s.nudge === "function",
  };
}

// Decodes a PNG data URL and returns image statistics for each region.
async function analyzeImage({ dataUrl, view, rect, regions, params }) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const sx = W / view.w;
  const sy = H / view.h;
  const bx0 = Math.max(0, Math.round(rect.left * sx));
  const by0 = Math.max(0, Math.round(rect.top * sy));
  const bx1 = Math.min(W, Math.round((rect.left + rect.width) * sx));
  const by1 = Math.min(H, Math.round((rect.top + rect.height) * sy));
  if (bx1 <= bx0 || by1 <= by0) return { box: null, image: { W, H }, regions: [] };

  // sRGB 8-bit value to linear light.
  const lin = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  const eps = lin[1];
  const encode = (y) => (y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055);
  const round = (v, p) => Math.round(v * p) / p;

  const out = [];
  for (const rg of regions) {
    const bw = bx1 - bx0;
    const bh = by1 - by0;
    const x0 = bx0 + Math.floor((bw * rg.x0) / 100);
    const y0 = by0 + Math.floor((bh * rg.y0) / 100);
    const x1 = bx0 + Math.ceil((bw * rg.x1) / 100);
    const y1 = by0 + Math.ceil((bh * rg.y1) / 100);
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 1 || h < 1) {
      out.push({ name: rg.name, error: "region is empty" });
      continue;
    }
    const d = cx.getImageData(x0, y0, w, h).data;
    const n = w * h;
    const lum = new Float32Array(n);
    let clipped = 0;
    let crushed = 0;
    let satSum = 0;
    for (let i = 0; i < n; i++) {
      const r = d[i * 4];
      const g = d[i * 4 + 1];
      const b = d[i * 4 + 2];
      const y = 0.2126 * lin[r] + 0.7152 * lin[g] + 0.0722 * lin[b];
      lum[i] = y;
      if (r >= 254 || g >= 254 || b >= 254) clipped++;
      if (y < params.shadowFloor) crushed++;
      const mx = Math.max(r, g, b);
      if (mx > 0) satSum += (mx - Math.min(r, g, b)) / mx;
    }
    const sorted = lum.slice().sort();
    const q = (p) => sorted[Math.min(n - 1, Math.floor(p * (n - 1)))];
    const p1 = q(0.01);
    const p99 = q(0.99);
    const stops = Math.log2(Math.max(p99, eps) / Math.max(p1, eps));

    // Local contrast: standard deviation of display-encoded luminance in 8x8 blocks.
    const B = 8;
    const stds = [];
    for (let by = 0; by + B <= h; by += B) {
      for (let bx = 0; bx + B <= w; bx += B) {
        let s = 0;
        let s2 = 0;
        for (let yy = 0; yy < B; yy++) {
          for (let xx = 0; xx < B; xx++) {
            const e = encode(lum[(by + yy) * w + bx + xx]);
            s += e;
            s2 += e * e;
          }
        }
        const m = s / (B * B);
        stds.push(Math.sqrt(Math.max(0, s2 / (B * B) - m * m)));
      }
    }
    // Median over blocks with any texture, so a plain background doesn't pull it to zero.
    const textured = stds.filter((v) => v >= params.flatBlockStd).sort((a, b) => a - b);
    const localContrast = textured.length ? textured[Math.floor(textured.length / 2)] : stds.length ? 0 : null;
    const flatBlockPct = stds.length ? (100 * (stds.length - textured.length)) / stds.length : null;
    // Banding runs are set in CSS px, so the same page scores the same at any pixel ratio.
    const bandMinRun = Math.max(2, Math.round(params.bandMinRunCss * sx));

    // Banding heuristic: long horizontal runs of identical values with a 1..step edge on each side.
    const px = (x, y) => (y * w + x) * 4;
    const same = (a, b) => d[a] === d[b] && d[a + 1] === d[b + 1] && d[a + 2] === d[b + 2];
    const stepDiff = (a, b) => {
      const m = Math.max(Math.abs(d[a] - d[b]), Math.abs(d[a + 1] - d[b + 1]), Math.abs(d[a + 2] - d[b + 2]));
      return m >= 1 && m <= params.bandStep;
    };
    let bandPx = 0;
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        let j = x + 1;
        const a = px(x, y);
        while (j < w && same(a, px(j, y))) j++;
        const len = j - x;
        if (len >= bandMinRun) {
          let band = false;
          if (x > 0 && j < w) band = stepDiff(a, px(x - 1, y)) && stepDiff(a, px(j, y));
          else if (x === 0 && j === w) {
            band = (y > 0 && stepDiff(a, px(0, y - 1))) || (y < h - 1 && stepDiff(a, px(0, y + 1)));
          }
          if (band) bandPx += len;
        }
        x = j;
      }
    }

    out.push({
      name: rg.name,
      box: { x0, y0, x1, y1, width: w, height: h },
      pixels: n,
      luminance: {
        p1: round(p1, 1e5),
        p5: round(q(0.05), 1e5),
        p50: round(q(0.5), 1e5),
        p95: round(q(0.95), 1e5),
        p99: round(p99, 1e5),
      },
      tonalRangeStops: round(stops, 100),
      clippedPct: round((100 * clipped) / n, 100),
      crushedPct: round((100 * crushed) / n, 100),
      localContrastMedian: localContrast === null ? null : round(localContrast, 1e4),
      flatBlockPct: flatBlockPct === null ? null : round(flatBlockPct, 100),
      meanSaturation: round(satSum / n, 1e4),
      bandingPct: round((100 * bandPx) / n, 100),
    });
  }
  return { box: { x0: bx0, y0: by0, x1: bx1, y1: by1 }, image: { W, H }, regions: out };
}

// Compares two PNGs inside a box. Returns the share of pixels that changed, and optionally a diff image.
async function diffImages({ urlA, urlB, box, delta, makeImage }) {
  const load = async (u) => {
    const img = new Image();
    img.src = u;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0);
    return cx.getImageData(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
  };
  const A = await load(urlA);
  const B = await load(urlB);
  const w = A.width;
  const h = A.height;
  const lin = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  const encode = (y) => (y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055);
  const lumOf = (d, i) => encode(0.2126 * lin[d[i]] + 0.7152 * lin[d[i + 1]] + 0.0722 * lin[d[i + 2]]);
  const out = makeImage ? new ImageData(w, h) : null;
  let changed = 0;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const ea = lumOf(A.data, i);
    const eb = lumOf(B.data, i);
    const hit = Math.abs(ea - eb) > delta;
    if (hit) changed++;
    if (out) {
      if (hit) {
        out.data[i] = 255;
        out.data[i + 1] = 40;
        out.data[i + 2] = 40;
      } else {
        const g = Math.round(ea * 0.35 * 255);
        out.data[i] = out.data[i + 1] = out.data[i + 2] = g;
      }
      out.data[i + 3] = 255;
    }
  }
  let diffUrl = null;
  if (out) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    cv.getContext("2d").putImageData(out, 0, 0);
    diffUrl = cv.toDataURL("image/png");
  }
  return { changedPct: Math.round((10000 * changed) / (w * h)) / 100, diffUrl };
}

// ---------- node side ----------

const toDataUrl = (buf) => "data:image/png;base64," + buf.toString("base64");
const num = (v, d = 2) => (typeof v === "number" ? v.toFixed(d) : "n/a");
const quantile = (sorted, q) =>
  sorted.length ? sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1))] : null;
const round2 = (v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v);
const slug = (s) => String(s).replace(/[^\w-]+/g, "_").slice(0, 40) || "layer";

const METRIC_KEYS = [
  ["p50", (r) => r.luminance.p50],
  ["p99", (r) => r.luminance.p99],
  ["tonalRangeStops", (r) => r.tonalRangeStops],
  ["clippedPct", (r) => r.clippedPct],
  ["crushedPct", (r) => r.crushedPct],
  ["localContrastMedian", (r) => r.localContrastMedian],
  ["meanSaturation", (r) => r.meanSaturation],
  ["bandingPct", (r) => r.bandingPct],
];
const metricsOf = (r) => Object.fromEntries(METRIC_KEYS.map(([k, f]) => [k, f(r)]));

function regionLine(r) {
  if (r.error) return `  ${r.name}: ${r.error}`;
  const l = r.luminance;
  return (
    `  ${r.name} (${r.box.width}x${r.box.height} px): luminance p1/p5/p50/p95/p99 = ` +
    `${l.p1}/${l.p5}/${l.p50}/${l.p95}/${l.p99}, range ${num(r.tonalRangeStops)} stops, ` +
    `clipped ${num(r.clippedPct)}%, crushed ${num(r.crushedPct)}%, local contrast ${num(r.localContrastMedian, 4)} ` +
    `(${num(r.flatBlockPct)}% flat blocks), saturation ${num(r.meanSaturation, 3)}, banding ${num(r.bandingPct)}%`
  );
}

async function measureSize(browser, decoder, size, report) {
  const label = `${size.width}x${size.height}` + (size.dpr !== 1 ? `@${size.dpr}` : "");
  const fileLabel = label.replace("@", "-dpr");
  const rec = {
    label,
    width: size.width,
    height: size.height,
    deviceScaleFactor: size.dpr,
    status: "measured",
    warnings: [],
    notes: [],
    files: [],
  };
  const warn = (msg) => {
    rec.warnings.push(msg);
    report.warnings.push(`${label}: ${msg}`);
  };
  const skip = (item, reason) => {
    rec.notes.push(`${item} skipped: ${reason}`);
    report.skipped.push({ size: label, item, reason });
  };
  report.sizes.push(rec);
  console.log(`\n== ${label} ==`);

  const ctxOptions = { viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr };
  if (size.width <= MOBILE_MAX_WIDTH && browserName !== "firefox") {
    ctxOptions.isMobile = true;
    ctxOptions.hasTouch = true;
  }
  let context = null;
  let waitQuiet = null;
  try {
    context = await browser.newContext(ctxOptions);
    await context.addInitScript(installProbe);
    const page = await context.newPage();
    rec.pageErrors = [];
    page.on("pageerror", (err) => rec.pageErrors.push(err.message));
    await page.goto(url, { waitUntil: "load" });
    await sleep(waitMs); // loaders, fonts, and intro animations

    // Find the target.
    const target = await page.evaluate(probeTarget, selector);
    if (!target.matched || !target.canvas || !target.gl) {
      rec.status = "skipped";
      if (!target.matched) {
        rec.reason = `no element matches "${selector}"`;
        if (target.canvasCount === 0) rec.reason += " (the page has no canvas)";
      } else if (!target.canvas) {
        rec.reason = `"${selector}" matched an element with no canvas inside`;
      } else {
        rec.reason =
          `the canvas has no WebGL or WebGL2 context` +
          (target.glCanvases ? ` (${target.glCanvases} other canvas(es) do; check --selector)` : "") +
          `. A 2D canvas, a transferred OffscreenCanvas, or a scene that did not start cannot be measured.`;
      }
      console.log(`nothing to measure: ${rec.reason}`);
      return rec;
    }
    rec.target = { name: target.name, context: target.gl };

    // Waits until the canvas has made no draw calls for QUIET_MS, up to QUIET_CAP_MS.
    // A fixed sleep is not enough: a damped camera can glide for over a second.
    waitQuiet = async () => {
      const t0 = Date.now();
      let last = (await page.evaluate(readCounters, selector)).canvasDraws;
      let quietSince = Date.now();
      while (Date.now() - t0 < QUIET_CAP_MS) {
        await sleep(50);
        const now = (await page.evaluate(readCounters, selector)).canvasDraws;
        if (now !== last) {
          last = now;
          quietSince = Date.now();
        } else if (Date.now() - quietSince >= QUIET_MS) return { rested: true, ms: Date.now() - t0 };
      }
      return { rested: false, ms: Date.now() - t0 };
    };

    // Scene hook.
    const hook = await page.evaluate(probeScene);
    rec.hook = hook;
    if (hook?.ready) {
      rec.ready = await page.evaluate(waitReady, READY_TIMEOUT_MS);
      if (rec.ready !== "ready") warn(`window.__scene.ready did not resolve (${rec.ready}); measurements may be early.`);
    }
    if (!hook) {
      rec.notes.push("window.__scene not found: freeze, ablation and flicker skipped. Captures are not deterministic.");
      report.skipped.push({ size: label, item: "scene hook", reason: "window.__scene is not defined" });
    }

    // Make sure the canvas is on screen: a scene may pause off-screen, which would fake a quiet rest check.
    if (await page.evaluate(ensureVisible, selector)) {
      rec.notes.push("the canvas was not in the first viewport; scrolled it into view before measuring.");
      await sleep(600);
    }
    const scrollY = await page.evaluate(() => window.scrollY);

    // A. Rest check.
    const c0 = await page.evaluate(readCounters, selector);
    await sleep(restMs);
    const c1 = await page.evaluate(readCounters, selector);
    rec.rest = {
      ms: restMs,
      canvasDrawCalls: c1.canvasDraws - c0.canvasDraws,
      canvasFramesWithDraws: c1.canvasFrames - c0.canvasFrames,
      allDrawCalls: c1.total - c0.total,
      allFramesWithDraws: c1.frames - c0.frames,
    };
    console.log(
      `rest ${restMs} ms: ${rec.rest.canvasDrawCalls} draw calls in ${rec.rest.canvasFramesWithDraws} frame(s) on the canvas` +
        (rec.rest.allDrawCalls !== rec.rest.canvasDrawCalls ? ` (${rec.rest.allDrawCalls} on all canvases)` : ""),
    );
    if (rec.rest.canvasDrawCalls > 0) {
      warn(
        `${rec.rest.canvasDrawCalls} draw calls in ${rec.rest.canvasFramesWithDraws} frame(s) during ${restMs} ms of rest. ` +
          `Fine for a scene that is meant to move; otherwise render on demand.`,
      );
    }

    // A. Pixel ratio.
    const ratio = await page.evaluate(readRatio, selector);
    rec.pixelRatio = {
      backing: `${ratio.backingWidth}x${ratio.backingHeight}`,
      cssWidth: ratio.cssWidth,
      canvasRatio: ratio.ratio,
      devicePixelRatio: ratio.devicePixelRatio,
    };
    console.log(
      `pixel ratio: canvas ${ratio.backingWidth}x${ratio.backingHeight} backing px over ${ratio.cssWidth} css px wide = ` +
        `${ratio.ratio ?? "n/a"} (devicePixelRatio ${ratio.devicePixelRatio})`,
    );
    if (ratio.ratio !== null && ratio.ratio > PIXEL_RATIO_LIMIT + 0.01) {
      warn(`canvas pixel ratio ${ratio.ratio} is above ${PIXEL_RATIO_LIMIT}. Cap it, for example Math.min(devicePixelRatio, ${PIXEL_RATIO_LIMIT}).`);
    }

    // A. Frame timing during a small programmatic scroll.
    const fr = await page.evaluate(sampleFrames, { durationMs: FRAME_SAMPLE_MS, step: SCROLL_STEP_PX, span: SCROLL_SPAN_PX });
    const intervals = fr.timestamps.slice(1).map((t, i) => t - fr.timestamps[i]);
    const sortedIv = [...intervals].sort((a, b) => a - b);
    const longFrames = intervals.filter((v) => v > LONG_FRAME_MS).length;
    rec.frameTiming = {
      note: "headless and indicative only; not a device test",
      frames: intervals.length,
      medianMs: round2(quantile(sortedIv, 0.5)),
      p95Ms: round2(quantile(sortedIv, 0.95)),
      maxMs: round2(sortedIv[sortedIv.length - 1] ?? null),
      longFrames,
      longFrameMs: LONG_FRAME_MS,
      scrolled: fr.scrollable,
      drawCalls: fr.calls,
      framesWithDraws: fr.framesWithDraws,
    };
    console.log(
      `frame timing (headless, indicative only, not a device test): median ${num(rec.frameTiming.medianMs, 1)} ms, ` +
        `p95 ${num(rec.frameTiming.p95Ms, 1)} ms, long frames (>${LONG_FRAME_MS} ms) ${longFrames} of ${intervals.length}, ` +
        `draw calls ${fr.calls} in ${fr.framesWithDraws} frame(s)` +
        (fr.scrollable ? "" : ", page not scrollable"),
    );
    if (longFrames > LONG_FRAMES_LIMIT) {
      const msg = `${longFrames} long frames (over ${LONG_FRAME_MS} ms) in a ${FRAME_SAMPLE_MS / 1000} s scroll sample, median ${num(rec.frameTiming.medianMs, 1)} ms.`;
      // Isolated long frames are common in headless software GL. A slow median is not.
      if (rec.frameTiming.medianMs > SLOW_MEDIAN_MS) warn(`${msg} Headless timing is indicative; confirm on a device.`);
      else rec.notes.push(`${msg} The median is fine, so this is likely headless noise; confirm on a device.`);
    }
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), scrollY);
    // A damped camera keeps drawing after the scroll stops. Wait for it to rest.
    const quiet = await waitQuiet();
    if (!quiet.rested) {
      rec.notes.push(`the scene kept drawing for ${QUIET_CAP_MS} ms after the scroll was restored; captures may include motion.`);
    }

    // C. Freeze.
    let frozen = false;
    if (hook?.freeze) {
      try {
        await page.evaluate((t) => window.__scene.freeze(t), freezeTime);
        frozen = true;
        await sleep(SETTLE_MS);
        await waitQuiet(); // freeze may render once; count only what keeps going
        const f0 = await page.evaluate(readCounters, selector);
        await sleep(FREEZE_CHECK_MS);
        const f1 = await page.evaluate(readCounters, selector);
        const after = f1.canvasDraws - f0.canvasDraws;
        rec.freeze = { timeSeconds: freezeTime, drawCallsAfterFreeze: after };
        if (after > 0) {
          rec.notes.push(`${after} draw calls continued after freeze(${freezeTime}); captures may not repeat exactly.`);
        }
      } catch (err) {
        warn(`window.__scene.freeze threw: ${err.message}`);
      }
    } else if (hook) {
      skip("freeze", "window.__scene.freeze is not a function");
    }
    rec.frozen = frozen;

    // B. Image statistics on the composed page.
    const view = ratio.viewport;
    const shoot = async (name) => {
      const buf = await page.screenshot();
      const file = `${fileLabel}-${name}.png`;
      await writeFile(join(outDir, file), buf);
      rec.files.push(file);
      return toDataUrl(buf);
    };
    const analyze = (dataUrl, rect) =>
      decoder.evaluate(analyzeImage, {
        dataUrl,
        view,
        rect,
        regions: regionSpecs,
        params: { shadowFloor: SHADOW_FLOOR, bandMinRunCss: BAND_MIN_RUN_CSS_PX, bandStep: BAND_STEP, flatBlockStd: FLAT_BLOCK_STD },
      });

    const rectNow = (await page.evaluate(readRatio, selector)).rect;
    const baseUrl = await shoot("base");
    const base = await analyze(baseUrl, rectNow);
    if (!base.box) {
      skip("image statistics", "the canvas has no visible area in the viewport");
      console.log("image statistics skipped: the canvas has no visible area in the viewport");
    } else {
      rec.box = base.box;
      rec.regions = base.regions;
      console.log("image statistics (composed page, viewport screenshot):");
      for (const r of base.regions) console.log(regionLine(r));
      const main = base.regions.find((r) => r.name === "canvas");
      if (main && !main.error && main.clippedPct > CLIPPED_LIMIT_PCT) {
        warn(`clipped highlights ${num(main.clippedPct)}% of the canvas box (limit ${CLIPPED_LIMIT_PCT}%). Check the light, exposure and tone mapping, and look at a crop.`);
      }
      if (main && !main.error && main.tonalRangeStops < 0.01 && main.flatBlockPct >= FLAT_CANVAS_PCT) {
        warn(
          `the canvas box is one flat tone in the screenshot. The canvas may be hidden behind a page background ` +
            `(a canvas at z-index: -1 needs body and main to be transparent), or it draws nothing. ` +
            `Every other number for this size describes that flat area, not the scene.`,
        );
      }

      // C. Flicker.
      if (doFlicker) {
        if (!hook?.nudge) {
          skip("flicker", hook ? "window.__scene.nudge is not a function" : "window.__scene is not defined");
        } else {
          try {
            await page.evaluate(([dx, dy]) => window.__scene.nudge(dx, dy), [FLICKER_NUDGE_PX, FLICKER_NUDGE_PX]);
            await sleep(SETTLE_MS);
            const nudged = await shoot("nudged");
            const d = await decoder.evaluate(diffImages, {
              urlA: baseUrl,
              urlB: nudged,
              box: base.box,
              delta: PIXEL_CHANGE_DELTA,
              makeImage: true,
            });
            const diffFile = `${fileLabel}-flicker-diff.png`;
            await writeFile(join(outDir, diffFile), Buffer.from(d.diffUrl.split(",")[1], "base64"));
            rec.files.push(diffFile);
            rec.flicker = { nudgePx: FLICKER_NUDGE_PX, changedPct: d.changedPct, delta: PIXEL_CHANGE_DELTA, diff: diffFile };
            console.log(
              `flicker: ${d.changedPct}% of pixels changed by more than ${PIXEL_CHANGE_DELTA} after a ${FLICKER_NUDGE_PX} px nudge. ` +
                `Open ${diffFile}: edges are expected, speckle away from edges is shimmer.`,
            );
          } catch (err) {
            warn(`flicker check failed: ${err.message}`);
          } finally {
            await page.evaluate(([dx, dy]) => window.__scene.nudge(dx, dy), [-FLICKER_NUDGE_PX, -FLICKER_NUDGE_PX]).catch(() => {});
            await sleep(SETTLE_MS);
          }
        }
      }

      // C. Ablation.
      if (doAblate) {
        if (!hook?.layers?.length || !hook.setLayer) {
          skip("ablation", hook ? "window.__scene needs a non-empty layers array and setLayer" : "window.__scene is not defined");
        } else {
          rec.ablation = [];
          console.log("ablation (layer off, change from baseline):");
          const baseMain = base.regions.find((r) => r.name === "canvas");
          for (const name of hook.layers) {
            const entry = { layer: name };
            try {
              await page.evaluate((a) => window.__scene.setLayer(a.name, false), { name });
              await sleep(SETTLE_MS);
              const url2 = await shoot(`off-${slug(name)}`);
              const shot = await analyze(url2, rectNow);
              const main2 = shot.regions.find((r) => r.name === "canvas");
              const dd = await decoder.evaluate(diffImages, {
                urlA: baseUrl,
                urlB: url2,
                box: base.box,
                delta: PIXEL_CHANGE_DELTA,
                makeImage: false,
              });
              const a = metricsOf(baseMain);
              const b = metricsOf(main2);
              entry.changedPct = dd.changedPct;
              entry.metrics = b;
              entry.delta = Object.fromEntries(
                Object.keys(a).map((k) => [k, a[k] === null || b[k] === null ? null : Math.round((b[k] - a[k]) * 1e4) / 1e4]),
              );
              if (dd.changedPct < ABLATE_NEGLIGIBLE_PCT) {
                entry.note = "removing this layer changes almost nothing; check that it earns its cost, or that setLayer works";
              }
            } catch (err) {
              entry.error = err.message;
              warn(`ablation of layer "${name}" failed: ${err.message}`);
            } finally {
              await page.evaluate((a) => window.__scene.setLayer(a.name, true), { name }).catch(() => {});
              await sleep(SETTLE_MS);
            }
            rec.ablation.push(entry);
            if (entry.error) console.log(`  ${name}: error, ${entry.error}`);
            else {
              const d = entry.delta;
              console.log(
                `  ${name}: ${entry.changedPct}% of pixels changed; p50 ${num(d.p50, 4)}, p99 ${num(d.p99, 4)}, stops ${num(d.tonalRangeStops)}, ` +
                  `clipped ${num(d.clippedPct)}, crushed ${num(d.crushedPct)}, local contrast ${num(d.localContrastMedian, 4)}, ` +
                  `saturation ${num(d.meanSaturation, 3)}, banding ${num(d.bandingPct)}` +
                  (entry.note ? `. NOTE: ${entry.note}` : ""),
              );
            }
          }
        }
      }
    }
    if (hook && !doAblate && hook.layers?.length) {
      rec.notes.push(`hook layers available: ${hook.layers.join(", ")}. Use --ablate to test each one.`);
    }
    for (const n of rec.notes) console.log(`note: ${n}`);
  } finally {
    await context?.close().catch(() => {});
  }
  return rec;
}

// ---------- run ----------

const report = {
  url,
  timestamp: new Date().toISOString(),
  browser: browserName,
  selector,
  waitMs,
  restMs,
  thresholds: {
    PIXEL_RATIO_LIMIT,
    CLIPPED_LIMIT_PCT,
    LONG_FRAME_MS,
    LONG_FRAMES_LIMIT,
    SLOW_MEDIAN_MS,
    SHADOW_FLOOR,
    BAND_MIN_RUN_CSS_PX,
    FLAT_BLOCK_STD,
    FLAT_CANVAS_PCT,
    QUIET_MS,
    BAND_STEP,
    PIXEL_CHANGE_DELTA,
    FLICKER_NUDGE_PX,
  },
  note: "Frame timing is headless and indicative only; it is not a device test. Thresholds are starting points.",
  sizes: [],
  skipped: [],
  warnings: [],
};

let browser = null;
let decoderContext = null;
let launched = false;
let setupError = null;

try {
  await mkdir(outDir, { recursive: true });
  browser = await playwright[browserName].launch({ headless: true });
  launched = true;
  decoderContext = await browser.newContext();
  const decoder = await decoderContext.newPage();
  await decoder.goto("about:blank");
  for (const size of sizes) await measureSize(browser, decoder, size, report);
} catch (err) {
  setupError = err;
} finally {
  await decoderContext?.close().catch(() => {});
  try {
    await browser?.close();
  } catch (err) {
    console.warn(`browser close failed: ${err.message}`);
  }
}

const measured = report.sizes.filter((s) => s.status === "measured");
if (setupError) report.error = String(setupError.message ?? setupError);
// A size with nothing to measure, while others measured, is worth a look: a
// fallback that replaces the canvas on purpose is fine, a scene that failed to
// start at that size is not.
if (!setupError && measured.length > 0)
  for (const s of report.sizes.filter((x) => x.status === "skipped"))
    report.warnings.push(`${s.label}: not measured (${s.reason}). If a fallback replaces the scene at this size on purpose, say so in DESIGN.md.`);
try {
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "metrics.json"), JSON.stringify(report, null, 2));
} catch (err) {
  console.error(`could not write metrics.json: ${err.message}`);
}

let exitCode = 0;
if (setupError) {
  console.error(`\nframe-metrics failed: ${setupError.message}`);
  if (!launched) console.error("The browser did not start. Try: npx playwright install chromium");
  else console.error("The page failed to load or measure. Check that the URL is reachable.");
  exitCode = 3;
} else if (measured.length === 0) {
  console.error(`\nNothing to measure at ${url}: ${report.sizes.map((s) => `${s.label}: ${s.reason}`).join("; ")}`);
  exitCode = 2;
} else {
  console.log("\nHeadless frame timing is indicative only. Confirm speed on a real device.");
  for (const w of report.warnings) console.log(`WARNING: ${w}`);
  console.log(`Wrote ${join(outDir, "metrics.json")}`);
  exitCode = report.warnings.length ? 1 : 0;
  if (!report.warnings.length) console.log("No warnings.");
}
process.exitCode = exitCode;

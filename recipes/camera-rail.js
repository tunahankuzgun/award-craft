/*
 * camera-rail.js: a 3D camera that travels through a scene as the visitor scrolls.
 *
 * Job in a design: a scroll story told in chapters. Each chapter is a real HTML
 * section with its own text. A fixed canvas sits behind them, and the camera
 * glides from one authored shot to the next. When a chapter's text is centered
 * in the window, the camera is exactly on that chapter's shot.
 *
 * How it works:
 *   - Native scroll is the only input. No wheel capture, no snapping.
 *   - The camera is a pure function of scroll position. The same position gives
 *     the same frame going forward, going backward, by a deep link, or after a
 *     reload. No state is built from scroll deltas.
 *   - Two progress values. The exact one (straight from scroll) decides the
 *     active chapter and calls onChange: use it for nav, aria-current, the URL
 *     hash and live controls. The smoothed one only moves the camera.
 *   - One smoother. When Lenis already smooths the page, pass a getter for the
 *     current instance: lenis: () => smooth.lenis (see ./lenis-gsap.js, which
 *     makes or drops the instance when the motion setting changes). While it
 *     returns an instance, the rail follows the scroll position as it is.
 *     Otherwise the rail damps once.
 *   - Fast scrolls glide; jumps cut. The camera never lags more than one chapter
 *     behind the scroll. A jump of more than one chapter between two scroll
 *     events (a deep link, restored scroll, a hash link, the End key) cuts.
 *   - The path is a centripetal Catmull-Rom curve through every key (position and
 *     look-at target as two curves), sampled by arc length for even speed. Each
 *     segment is eased, so the camera dwells near each shot.
 *   - Rendering is on demand. The loop stops once the smoothed value reaches the
 *     exact one, and nothing draws while the page is still.
 *
 * Loading three: this file does not import three. Pass the two classes it needs.
 * That way a visitor without WebGL2 never downloads three. Check WebGL2 first,
 * then import (the same order dom-gl-sync.js uses):
 *
 *   if (WebGL.isWebGL2Available()) {
 *     const { Vector3, CatmullRomCurve3 } = await import("three");
 *     const rail = initCameraRail({ three: { Vector3, CatmullRomCurve3 }, ... });
 *   }
 *
 * Markup (the canvas never holds text; every chapter is plain HTML):
 *   <canvas id="stage" aria-hidden="true"></canvas>   // position: fixed; inset: 0; z-index: -1
 *   <main>
 *     <section data-chapter="arrival" id="arrival"><h2>Arrival</h2><p>Real text.</p></section>
 *     <section data-chapter="workshop" id="workshop"><h2>The workshop</h2><p>...</p></section>
 *   </main>
 *   section[data-chapter] { min-height: calc(var(--chapter-weight, 1) * 100svh); background: transparent; }
 *   Keep body, main and the sections transparent, and set the page background on
 *   html. A background on body paints over a canvas at z-index: -1 and hides it.
 *
 * Usage:
 *   const rail = initCameraRail({
 *     three: { Vector3, CatmullRomCurve3 },
 *     camera,                                   // a PerspectiveCamera
 *     chapters: [
 *       { key: "arrival",  position: [0, 1.6, 8], target: [0, 1.4, 0], fov: 40, weight: 1 },
 *       { key: "workshop", position: [-3, 1.5, 2], target: [-4, 1.2, -2], fov: 40, weight: 1.4,
 *         mobile: { position: [-3, 1.6, 4.5], fov: 48 } },  // portrait: further back, wider
 *     ],
 *     render: () => renderer.render(scene, camera),
 *     onChange: (index) => { setNav(index); inertInactive(index); },
 *     lenis: () => smooth.lenis,                // only when Lenis smooths the page
 *     lambda: 5,
 *   });
 *   // rail.refresh() after layout changes you caused; rail.destroy() on teardown.
 *
 * render({ chapter, index, focus }) receives the drawn position in chapter units
 * (0 to chapters.length - 1, fractional between shots), the committed chapter,
 * and the interpolated focus distance. rail.progress is the exact position as
 * 0 to 1 over the whole story.
 * onChange and render run once inside initCameraRail, before it returns, so they
 * must not read the returned `rail` on that first call.
 *
 * Keep the renderer size and camera.aspect in your own resize handler, then
 * call rail.refresh() so the rail re-measures and draws.
 *
 * When NOT to use: a scene the visitor explores freely (use orbit or drag), a
 * film that should simply play (use a scrubbed video, see references/techniques.md),
 * or chapters that differ only by copy.
 *
 * Adapt:
 *   - lambda: 3 to 6 is a slow, cinematic follow. 8 to 12 is tighter. Ignored
 *     while Lenis runs.
 *   - Keep each target off the vertical line through its camera position.
 *     lookAt flips when the camera looks straight up or down.
 *   - Chapter fields: position, target, fov, optional focus (lerped and passed to
 *     render, for a depth-of-field pass), optional weight (sets --chapter-weight
 *     on the section, so CSS can make heavier chapters taller), optional mobile
 *     override ({ position, target, fov }, any subset).
 *   - The portrait override applies when the window is taller than wide
 *     (portraitBelow, an aspect ratio, default 1). It reads window shape, never the user agent.
 *   - Check the path, not only the keys: use rail.poseAt(p) to sample positions
 *     and test sightlines against walls. Add a waypoint or use a cut where the
 *     direct path crosses one. Avoid large changes in position, gaze and FOV all
 *     at once between neighbors.
 *
 * Accessibility:
 *   - Text stays in the DOM. Keyboard paging, the scrollbar and find-in-page work.
 *   - Reduced motion: no travel. The camera cuts to each chapter's shot, and the
 *     recipe renders only when the active chapter changes. For a softer cut,
 *     crossfade the canvas opacity in onChange.
 *   - onChange fires for the committed chapter only. Announce it from there, not
 *     on every threshold crossed. Give hidden chapters `inert` and
 *     `visibility: hidden`, not only opacity: 0.
 *   - Any entry point: the first frame is drawn at the current scroll position,
 *     with no flight from the first shot. onChange fires once at start. Jumps cut.
 *   - A resize re-measures without a cut, so a phone's address bar hiding does
 *     not jolt the camera. Only a switch between portrait and landscape cuts.
 *
 * DESIGN.md tokens: the chapter ledger in section 6 (chapters, weights, shots).
 * Easing and lambda come from the motion tokens.
 *
 * Dependencies: ./damp.js, ./motion-preference.js. three classes come from the caller.
 */
import { createTicker, damp, clamp } from "./damp.js";
import { isReducedMotion, onMotionPreferenceChange } from "./motion-preference.js";

const SAMPLES_PER_SEGMENT = 40; // arc-length table density per key-to-key segment
const REST_EPS = 0.0005; // in chapter units: closer than this, snap and stop the loop
// A jump of more than one chapter between two scroll events (a deep link, scroll
// restoration after a reload, a hash link, the End key) cuts instead of gliding.
// A long glide would replay the path as an intro and can pass through walls.
const JUMP_CUT = 1;
// A fast scroll is not a jump: it glides, but the camera never trails the
// scroll by more than this, in chapter units.
const MAX_LAG = 1;

const smoothstep = (s) => s * s * (3 - 2 * s); // flat at both ends: the camera dwells at each key
const lerp = (a, b, t) => a + (b - a) * t;

export function initCameraRail({
  three,
  camera,
  chapters,
  sections,
  onChange = () => {},
  render,
  lenis = null,
  lambda = 5,
  portraitBelow = 1,
}) {
  const { Vector3, CatmullRomCurve3 } = three;
  const els = sections ?? [...document.querySelectorAll("[data-chapter]")];
  if (!els.length || els.length !== chapters.length) {
    throw new Error("camera-rail: one [data-chapter] section is needed per chapter");
  }
  const n = chapters.length;

  els.forEach((el, i) => el.style.setProperty("--chapter-weight", String(chapters[i].weight ?? 1)));

  let centers = []; // document y of each section's center
  let rail = null; // resolved path for the current window shape
  let portrait = null;
  let exact = 0; // chapter units, 0..n-1, from scroll only
  let smooth = 0; // chapter units, drives the camera only
  let active = -1; // committed chapter
  let inView = true;
  let reduced = isReducedMotion();
  let lastFov = null;
  let destroyed = false;

  const tmpPos = new Vector3();
  const tmpTarget = new Vector3();

  // ---- path -------------------------------------------------------------

  function resolveKeys(usePortrait) {
    return chapters.map((c) => {
      const o = (usePortrait && c.mobile) || {};
      return {
        position: o.position ?? c.position,
        target: o.target ?? c.target,
        fov: o.fov ?? c.fov,
        focus: o.focus ?? c.focus,
      };
    });
  }

  // One curve through the keys, plus the arc-length fraction where each key sits.
  function buildCurve(points) {
    if (points.length < 2) return { curve: null, keyU: [0], single: points[0] };
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal");
    // Key i sits at t = i / (n - 1), which is division i * SAMPLES_PER_SEGMENT.
    curve.arcLengthDivisions = SAMPLES_PER_SEGMENT * (points.length - 1);
    const lengths = curve.getLengths();
    const total = lengths[lengths.length - 1] || 1;
    return { curve, keyU: points.map((_, i) => lengths[i * SAMPLES_PER_SEGMENT] / total) };
  }

  function buildRail() {
    portrait = window.innerWidth / window.innerHeight < portraitBelow;
    const keys = resolveKeys(portrait);
    rail = {
      keys,
      pos: buildCurve(keys.map((k) => k.position)),
      look: buildCurve(keys.map((k) => k.target)),
    };
  }

  function sampleCurve(c, i, e, out) {
    if (!c.curve) return out.set(...c.single);
    return c.curve.getPointAt(lerp(c.keyU[i], c.keyU[i + 1], e), out);
  }

  // Pure: the pose depends only on `p`, in chapter units (0..n-1).
  // It fills tmpPos and tmpTarget, and returns the FOV and focus.
  function pose(p) {
    const i = Math.min(Math.floor(p), Math.max(n - 2, 0));
    const e = n > 1 ? smoothstep(clamp(p - i, 0, 1)) : 0;
    const a = rail.keys[i];
    const b = rail.keys[Math.min(i + 1, n - 1)];
    sampleCurve(rail.pos, i, e, tmpPos);
    sampleCurve(rail.look, i, e, tmpTarget);
    const focus = a.focus != null && b.focus != null ? lerp(a.focus, b.focus, e) : undefined;
    return { fov: lerp(a.fov, b.fov, e), focus };
  }

  function draw(p) {
    const { fov, focus } = pose(p);
    camera.position.copy(tmpPos);
    camera.lookAt(tmpTarget); // lookAt each frame: no rotation interpolation, no flips
    if (fov !== lastFov) {
      camera.fov = fov;
      camera.updateProjectionMatrix(); // only when the FOV changed
      lastFov = fov;
    }
    render({ chapter: p, index: active, focus });
  }

  // ---- measuring and exact progress ---------------------------------------

  function measure() {
    centers = els.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + window.scrollY + r.height / 2;
    });
    const nowPortrait = window.innerWidth / window.innerHeight < portraitBelow;
    if (rail !== null && nowPortrait === portrait) return false;
    buildRail();
    return true; // the path changed
  }

  // Position of the window's center line between section centers, in chapter units.
  function readExact() {
    const y = window.scrollY + window.innerHeight / 2;
    if (y <= centers[0]) return 0;
    if (y >= centers[n - 1]) return n - 1;
    let i = 0;
    while (y >= centers[i + 1]) i++;
    return i + (y - centers[i]) / (centers[i + 1] - centers[i]);
  }

  function commit() {
    const index = clamp(Math.round(exact), 0, n - 1);
    if (index === active) return;
    active = index;
    onChange(index);
  }

  // ---- loop -------------------------------------------------------------

  // `lenis` may be an instance or a getter for the current one.
  const lenisRuns = () => !!(typeof lenis === "function" ? lenis() : lenis);

  const ticker = createTicker((dt) => {
    if (destroyed || !inView || reduced) return false;
    const follow = lenisRuns();
    const next = follow ? exact : damp(smooth, exact, lambda, dt);
    const done = follow || Math.abs(next - exact) < REST_EPS;
    const value = done ? exact : next;
    if (value !== smooth) {
      smooth = value;
      draw(smooth);
    }
    return !done; // false stops the ticker: the scene rests
  });

  // Recompute from scroll. `snap` skips the glide (first frame, load, a change
  // of window shape, re-entry). A plain resize does not snap.
  function update({ snap = false } = {}) {
    if (destroyed) return;
    const before = exact;
    exact = readExact();
    commit();
    if (reduced) {
      // A cut: draw only when the chapter changed, or when asked to redraw.
      if (snap || smooth !== active) {
        smooth = active;
        if (inView) draw(smooth);
      }
      return;
    }
    // Judge a jump by how far the scroll moved, not by how far the camera trails.
    if (snap || !inView || Math.abs(exact - before) > JUMP_CUT) {
      ticker.stop();
      smooth = exact;
      if (inView) draw(smooth);
      return;
    }
    // A fast scroll: keep gliding, but never trail by more than MAX_LAG.
    smooth = clamp(smooth, exact - MAX_LAG, exact + MAX_LAG);
    ticker.start();
  }

  // ---- listeners ----------------------------------------------------------

  const onScroll = () => update();
  // Re-measure. Cut only when the window changed shape and the path was rebuilt.
  const onResize = () => update({ snap: measure() });
  const onLoad = () => {
    measure();
    update({ snap: true });
  };
  const resizeObserver = new ResizeObserver(onResize);
  els.forEach((el) => resizeObserver.observe(el));
  resizeObserver.observe(document.documentElement);

  const visible = new Set();
  const visibilityObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    const was = inView;
    inView = visible.size > 0;
    // Coming back into view: jump to the current frame, never glide from a stale one.
    if (inView && !was) update({ snap: true });
  });
  els.forEach((el) => visibilityObserver.observe(el));

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  // Scroll restoration happens around load: draw where it lands, with no glide.
  window.addEventListener("load", onLoad);
  // Late fonts can move sections: re-measure like a resize.
  document.fonts?.ready.then(() => !destroyed && onResize());

  const offMotion = onMotionPreferenceChange((r) => {
    reduced = r;
    ticker.stop();
    update({ snap: true });
  });

  // ---- first frame: whatever the scroll position is, draw it ----------------

  measure();
  update({ snap: true });

  return {
    destroy() {
      destroyed = true;
      ticker.stop();
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("load", onLoad);
      offMotion();
      els.forEach((el) => el.style.removeProperty("--chapter-weight"));
    },
    // Re-measure after a layout change you caused. Like a resize, it cuts only
    // when the window changed shape.
    refresh() {
      update({ snap: measure() });
    },
    get activeIndex() {
      return active;
    },
    // Exact progress, 0..1 over the whole story.
    get progress() {
      return n > 1 ? exact / (n - 1) : 0;
    },
    // Sample the path for sightline tests: p in 0..1. Returns plain arrays.
    poseAt(p) {
      const { fov } = pose(clamp(p, 0, 1) * (n - 1));
      return { position: tmpPos.toArray(), target: tmpTarget.toArray(), fov };
    },
  };
}

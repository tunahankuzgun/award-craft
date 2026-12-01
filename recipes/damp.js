/*
 * damp.js: frame-rate independent easing and a small rAF ticker.
 *
 * Job in a design: smooth followers (cursor, scroll-linked values, marquee speed)
 * that converge the same way at 60, 120, or 144 Hz. A plain lerp such as
 * a + (b - a) * 0.1 runs faster on high-refresh screens; damp() does not.
 *
 * Adapt: choose lambda by feel.
 *   3 to 6    cinematic, slow settle
 *   8 to 12   snappy UI
 *   15 and up near-instant
 * In GSAP projects, drive the same math from gsap.ticker instead of createTicker.
 *
 * spring(state, target, stiffness, damping, dt) moves state.x toward target
 * with velocity state.v, so it can overshoot and settle: use it when a value
 * should feel alive (a focal detail that glances and rings) rather than glide.
 * The damping ratio is damping / (2 * sqrt(stiffness)): below 1 overshoots,
 * 1 settles without overshoot. Starting values for a slight overshoot:
 * stiffness about 170, damping about 14 (ratio about 0.5). Tune by eye on a
 * real device. dt is clamped to 0.1 s and split into steps of at most 1/120 s,
 * so the result is close to the same at 60, 120, or 144 Hz.
 *
 * Accessibility: damp() is pure math. createTicker() pauses while the tab is
 * hidden and stops when the callback returns false, so an idle page does no work.
 * Motion is still gated by motion-preference.js; check it before animating.
 *
 * DESIGN.md tokens: none. Keyframe timing comes from --dur-* and --ease-* in tokens.css.
 */

/** Exponential approach toward target. Same result at any frame rate. */
export function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

const SPRING_STEP = 1 / 120;

/**
 * Damped spring with unit mass, integrated with semi-implicit Euler.
 * state is { x, v } and is updated in place. Returns state.x.
 * Example: const eye = { x: 0, v: 0 }; each frame: spring(eye, targetX, 170, 14, dt).
 */
export function spring(state, target, stiffness, damping, dt) {
  let remaining = clamp(dt, 0, 0.1);
  while (remaining > 0) {
    const h = Math.min(remaining, SPRING_STEP);
    state.v += (stiffness * (target - state.x) - damping * state.v) * h; // velocity first
    state.x += state.v * h; // then position, with the new velocity
    remaining -= h;
  }
  return state.x;
}

/**
 * requestAnimationFrame loop. callback(dt seconds, timeMs) runs every frame.
 * dt comes only from rAF timestamps, so callback time does not shrink the next dt.
 * dt is clamped to 0.1 s so a stalled tab does not jump. Return false to stop.
 */
export function createTicker(callback) {
  let wanted = false; // start() was called and stop() was not
  let scheduled = false; // a rAF is pending
  let rafId = 0;
  let last = 0; // rAF timestamp of the previous frame

  function schedule() {
    if (!wanted || scheduled || document.hidden) return;
    scheduled = true;
    rafId = requestAnimationFrame(frame);
  }

  function frame(now) {
    scheduled = false;
    if (!wanted) return;
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now; // set from the frame timestamp, before the callback runs
    const keepGoing = callback(dt, now);
    if (keepGoing === false) {
      stop();
      return;
    }
    schedule();
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      scheduled = false;
    } else {
      last = performance.now(); // resume without a large dt
      schedule();
    }
  }

  function start() {
    if (wanted) return;
    wanted = true;
    last = performance.now();
    document.addEventListener("visibilitychange", onVisibility);
    schedule();
  }

  function stop() {
    wanted = false;
    cancelAnimationFrame(rafId);
    scheduled = false;
    document.removeEventListener("visibilitychange", onVisibility);
  }

  return {
    start,
    stop,
    get running() {
      return wanted;
    },
  };
}

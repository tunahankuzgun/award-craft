/*
 * scroll-lock.js: stops the page behind a menu, dialog, or lightbox from
 * scrolling, and gives it back exactly as it was.
 *
 *  lockScroll({ lenis })   locks and returns a release function.
 *  unlockScroll()          releases the most recent lock that is still held.
 *  isScrollLocked()        true while any lock is held.
 *
 * Job in a design: an overlay that covers the page (full-screen menu,
 * lightbox, modal dialog) holds the visitor's place. The page behind does not
 * scroll under the overlay, and does not jump when the overlay closes.
 *
 * When NOT to use: popovers, tooltips, dropdowns, or drawers that leave the
 * page usable around them. Those should not stop the page. Do not lock scroll
 * for an intro or loader that the visitor cannot dismiss, and never lock it
 * without a visible way to close the overlay (a close button and Escape).
 *
 * How it works: the first lock saves the inline overflow of <html> and <body>
 * and sets both to hidden. Locks nest: a dialog opened from a menu takes a
 * second lock, and the page unlocks only when the last one is released. The
 * last release writes back the saved inline values. An element that had no
 * inline overflow gets none again; the recipe never writes "unset" or
 * "auto", so stylesheet rules keep working. Release functions are safe to
 * call twice.
 *
 * Smooth scroll: pass the instance, or better a getter that returns the
 * current one: lockScroll({ lenis: () => smooth.lenis }), where smooth is the
 * return value of initSmoothScroll() in ./lenis-gsap.js. The instance is
 * stopped with the lock and the current one is started with the last release.
 * Prefer the getter: if the motion setting changes while the page is locked,
 * lenis-gsap.js destroys the old instance and may create a new one that was
 * never stopped, and Lenis can still scroll a page whose overflow is hidden.
 * While locked, the module re-reads getters when the motion setting changes
 * and stops any new instance; at release it starts only the instances that
 * are current then. A plain instance can't be followed this way. This relies
 * on initSmoothScroll() running before the first lock, which is the normal
 * startup order. Mark
 * scrollable areas inside the overlay with data-lenis-prevent so they keep
 * native scrolling.
 *
 * Layout shift: overflow: hidden removes a classic scrollbar, the page gets
 * wider, and anything measured from the width (masonry, centred headers,
 * canvases) re-lays out behind the overlay. Add this to the project CSS:
 *
 *   html { scrollbar-gutter: stable; }
 *
 * It reserves the scrollbar's space so the width does not change. Baseline
 * 2024. It has no effect with overlay scrollbars (the macOS default, phones),
 * where there is no width to lose anyway. Check fixed headers and full-bleed
 * sections after adding it: they now stop at the gutter.
 *
 * Adapt: call lockScroll() when the overlay opens and the release function
 * when it closes, including when it closes by Escape, a back navigation, or a
 * route change. In a component, release in the cleanup. Test touch scrolling
 * behind the overlay on the target devices.
 *
 * Accessibility and reduced motion: the lock changes no motion, so it applies
 * the same way under reduced motion. It does not manage focus: the overlay
 * still needs to move focus in, keep it inside while open (or use a modal
 * <dialog>), and return it to the opener on close. Scrolling inside the
 * overlay itself is not affected.
 *
 * Dependencies: ./motion-preference.js
 * Install: none
 */

import { onMotionPreferenceChange } from "./motion-preference.js";

const releases = []; // release functions of the locks still held, oldest first
const sources = new Set(); // what callers passed: instances or getters
const stopped = new Set(); // instances this module stopped
let saved = null; // { html, body } inline overflow before the first lock
let unsubscribe = null; // motion listener, active only while locked

const resolve = (source) => (typeof source === "function" ? source() : source) || null;

// Stops every current instance that is not stopped yet.
function stopCurrent() {
  for (const source of sources) {
    const instance = resolve(source);
    if (instance && !stopped.has(instance)) {
      instance.stop();
      stopped.add(instance);
    }
  }
}

/**
 * @param {{ lenis?: { stop(): void, start(): void } | (() => ({ stop(): void, start(): void } | null)) | null }} options
 *   an instance, or a getter that returns the current instance
 * @returns {() => void} release
 */
export function lockScroll({ lenis } = {}) {
  const html = document.documentElement;
  const body = document.body;

  if (releases.length === 0) {
    saved = { html: html.style.overflow, body: body.style.overflow };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    // lenis-gsap.js replaces its instance when the motion setting changes.
    // Its listener was added first, so this one sees the new instance.
    unsubscribe = onMotionPreferenceChange(stopCurrent);
  }
  if (lenis) sources.add(lenis);
  stopCurrent();

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const i = releases.indexOf(release);
    if (i !== -1) releases.splice(i, 1);
    if (releases.length > 0) return;

    html.style.overflow = saved ? saved.html : "";
    body.style.overflow = saved ? saved.body : "";
    saved = null;
    unsubscribe?.();
    unsubscribe = null;
    // Start only the instances that are current now. One destroyed during
    // the lock is skipped.
    const current = new Set([...sources].map(resolve).filter(Boolean));
    for (const instance of current) if (stopped.has(instance)) instance.start();
    sources.clear();
    stopped.clear();
  };

  releases.push(release);
  return release;
}

/** Releases the most recent lock that is still held. Does nothing if none is. */
export function unlockScroll() {
  releases[releases.length - 1]?.();
}

export function isScrollLocked() {
  return releases.length > 0;
}

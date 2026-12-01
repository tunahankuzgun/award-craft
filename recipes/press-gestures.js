/*
 * press-gestures.js: sorts pointer input on one interactive area into hover,
 * press-and-hold, tap, and a scoped secondary click.
 *
 *  initPressGestures(area, options)   returns a cleanup function.
 *
 *  onHover(point | null)     mouse or pen moves over the area with no press.
 *                            null when the pointer leaves.
 *  onHoldStart(point)        a primary press stayed down and still past the
 *                            latch (holdMs). Quick clicks never reach it.
 *  onHoldMove(point)         the held pointer moves (pointer capture keeps it
 *                            flowing outside the area).
 *  onHoldEnd(point, info)    the hold ended. info.cancelled is true when it
 *                            ended by pointercancel, lost capture, window blur,
 *                            a hidden tab, reduced motion, or cleanup.
 *  onTap(point)              a quick primary press that did not latch and did
 *                            not move. Fires for mouse too: check
 *                            point.pointerType if a quick click should do nothing.
 *  onSecondary(point)        a mouse or pen right click inside the area. The
 *                            native menu is suppressed only in that case.
 *
 *  point = { x, y, pointerType }, x and y in CSS px relative to the area's
 *  top-left corner.
 *
 * Job in a design: one signature object (a particle mark, a 3D model, an SVG
 * illustration, a type mark) answers different inputs with different
 * responses, without stealing scrolling, links, text selection, or the native
 * menu from the rest of the page. See references/interaction.md for choosing
 * the input-to-response mapping.
 *
 * When NOT to use: anything that must work for every visitor (forms, menus,
 * navigation, content). Those are buttons and links. Do not attach it to
 * body, main, or a full-page wrapper: the secondary click and selection rules
 * are only safe on a clearly bounded object. Do not use a hold or a secondary
 * click as the only path to something meaningful.
 *
 * Adapt:
 *  - holdMs { mouse: 150, touch: 350 } are starting values. Pen uses the mouse
 *    value. Shorter makes quick clicks latch by accident; longer feels dead.
 *  - moveTolerance (10 px) is the movement before the latch that means "the
 *    visitor is scrolling or selecting". The press is dropped, with no tap.
 *  - ignore is a selector. A press that starts on a matching element inside
 *    the area keeps native behaviour: no hold, no tap, no secondary override.
 *  - Touch: leave touch-action at its default (or pan-y) so the page still
 *    scrolls over the object. The browser then owns any finger drag and sends
 *    pointercancel, which ends the hold. A touch hold therefore works while the
 *    finger stays still; say so in the hint copy. Set touch-action: none on
 *    the area only if the hold must follow the finger, and only when the area
 *    is small enough that the page can still be scrolled around it.
 *  - Coordinates come from a cached getBoundingClientRect(), refreshed on
 *    press, on enter, and after scroll or resize. No layout read per frame.
 *  - Drive the visual response from one loop (createTicker in ./damp.js, or
 *    the GSAP ticker). The callbacks only store targets.
 *
 * Accessibility and reduced motion: when isReducedMotion() is true nothing
 * starts, no native behaviour is blocked, and the native context menu stays.
 * If reduced motion turns on mid-hold, the hold ends (cancelled) and hover is
 * cleared. Pointer listeners are passive and never call preventDefault, so
 * touch scrolling and focus are untouched. Text selection (user-select) and the
 * iOS callout (-webkit-touch-callout) are turned off on the area only while a
 * hold is latched, and the previous inline values are restored when it ends.
 * contextmenu is suppressed only for a mouse or pen right press that started
 * inside the area, not on an ignored element, and not while text is selected;
 * keyboard-opened and touch long-press menus stay native. Gestures end on
 * pointerup, pointercancel, lostpointercapture, window blur, and a hidden tab,
 * so a hold never stays latched after the visitor switches away. This recipe
 * gives no keyboard path: if a response means something, add a visible button
 * that does the same thing.
 *
 * Dependencies: ./motion-preference.js
 * Install: none
 */
import { isReducedMotion, onMotionPreferenceChange } from "./motion-preference.js";

const DEFAULT_IGNORE = "a, button, input, textarea, select, summary, label, [contenteditable]";

/**
 * @param {HTMLElement} area the signature object's box (canvas, svg, wrapper)
 * @param {object} options callbacks and thresholds, see the header
 * @returns {() => void} cleanup
 */
export function initPressGestures(
  area,
  {
    onHover,
    onHoldStart,
    onHoldMove,
    onHoldEnd,
    onSecondary,
    onTap,
    holdMs = {},
    moveTolerance = 10,
    ignore = DEFAULT_IGNORE,
  } = {},
) {
  if (!area) return () => {};
  const latch = { mouse: 150, touch: 350, ...holdMs };

  // Cached box of the area. Invalidated on scroll and resize.
  let rect = null;
  const getRect = () => (rect ??= area.getBoundingClientRect());
  const invalidate = () => {
    rect = null;
  };

  // The current primary press, or null.
  // { id, type, startX, startY, point, timer, held }
  let press = null;
  // The last pointerdown inside the area that may open a context menu.
  let secondaryDown = null;
  let hovering = false;
  let savedStyle = null;

  const kind = (type) => (type === "touch" ? "touch" : "mouse"); // pen and "" act like mouse
  const toPoint = (e) => {
    const r = getRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, pointerType: e.pointerType || "mouse" };
  };
  const isIgnored = (target) => {
    if (!(target instanceof Element)) return false;
    if (target.isContentEditable) return true;
    const hit = target.closest(ignore);
    return Boolean(hit && area.contains(hit));
  };
  const hasSelection = () => {
    const sel = window.getSelection?.();
    return Boolean(sel && !sel.isCollapsed && sel.toString().trim());
  };

  function suppressSelection() {
    if (savedStyle) return;
    const s = area.style;
    savedStyle = {
      userSelect: s.userSelect,
      webkitUserSelect: s.webkitUserSelect,
      webkitTouchCallout: s.webkitTouchCallout,
    };
    s.userSelect = "none";
    s.webkitUserSelect = "none";
    s.webkitTouchCallout = "none";
  }

  function restoreSelection() {
    if (!savedStyle) return;
    const s = area.style;
    s.userSelect = savedStyle.userSelect;
    s.webkitUserSelect = savedStyle.webkitUserSelect;
    s.webkitTouchCallout = savedStyle.webkitTouchCallout;
    savedStyle = null;
  }

  // Ends the current press. Clears state before releasing capture, because
  // releasing fires lostpointercapture, which calls back into this.
  function endPress(cancelled) {
    const p = press;
    if (!p) return;
    press = null;
    clearTimeout(p.timer);
    restoreSelection();
    if (area.hasPointerCapture?.(p.id)) {
      try {
        area.releasePointerCapture(p.id);
      } catch {
        /* pointer already gone */
      }
    }
    if (p.held) onHoldEnd?.(p.point, { cancelled });
  }

  function clearHover() {
    if (!hovering) return;
    hovering = false;
    onHover?.(null);
  }

  const onPointerDown = (e) => {
    invalidate();
    if (isReducedMotion()) return;
    if (e.button === 2 && e.pointerType !== "touch") {
      // Remember it for the contextmenu that follows (on press or on release,
      // depending on the OS).
      secondaryDown = isIgnored(e.target) ? null : { type: e.pointerType || "mouse" };
      return;
    }
    secondaryDown = null;
    if (e.button !== 0 || !e.isPrimary || press) return;
    if (isIgnored(e.target)) return;

    const type = kind(e.pointerType);
    press = {
      id: e.pointerId,
      type,
      startX: e.clientX,
      startY: e.clientY,
      point: toPoint(e),
      held: false,
      timer: 0,
    };
    try {
      area.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable (pointer already up): the gesture still ends on pointerup */
    }
    press.timer = setTimeout(() => {
      if (!press || press.held) return;
      press.held = true;
      suppressSelection();
      onHoldStart?.(press.point);
    }, latch[type]);
  };

  const onPointerMove = (e) => {
    if (press && e.pointerId === press.id) {
      press.point = toPoint(e);
      if (press.held) {
        onHoldMove?.(press.point);
      } else if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) > moveTolerance) {
        endPress(true); // scrolling, selecting, or dragging: not a hold, not a tap
      }
      return;
    }
    if (press || e.pointerType === "touch" || isReducedMotion()) return;
    hovering = true;
    onHover?.(toPoint(e));
  };

  const onPointerUp = (e) => {
    if (!press || e.pointerId !== press.id) return;
    press.point = toPoint(e);
    if (press.held) {
      endPress(false);
    } else {
      const point = press.point;
      endPress(true);
      onTap?.(point);
    }
  };

  const onPointerCancel = (e) => {
    if (press && e.pointerId === press.id) endPress(true);
  };

  // On touch and pen the browser captures the pointer to the element that was
  // hit. When that is a child (a canvas or svg path inside the area), moving
  // capture to the area makes the child fire lostpointercapture, which bubbles
  // here. Only the area's own loss of capture ends the press.
  const onLostCapture = (e) => {
    if (e.target === area) onPointerCancel(e);
  };

  const onPointerLeave = (e) => {
    if (e.pointerType !== "touch" && !press) clearHover();
  };

  const onContextMenu = (e) => {
    const down = secondaryDown;
    secondaryDown = null;
    // A native menu opening over a mouse press (Ctrl+click on macOS) can
    // swallow its pointerup. Drop the press. Touch presses are left alone,
    // because Android fires contextmenu during a long-press.
    if (press?.type === "mouse") endPress(true);
    if (!onSecondary || !down || isReducedMotion()) return; // keyboard menu, touch long-press: native
    if (isIgnored(e.target) || hasSelection()) return;
    e.preventDefault();
    invalidate();
    onSecondary({ ...toPoint(e), pointerType: down.type });
  };

  // While a hold is latched, stop selection and native drag starting inside the area.
  const onSelectStart = (e) => {
    if (press?.held) e.preventDefault();
  };

  const onWindowBlur = () => {
    endPress(true);
    clearHover();
    secondaryDown = null;
  };
  const onVisibility = () => {
    if (document.visibilityState === "hidden") onWindowBlur();
  };

  const unsubscribe = onMotionPreferenceChange((reduced) => {
    if (!reduced) return;
    endPress(true);
    clearHover();
    secondaryDown = null;
  });

  const passive = { passive: true };
  area.addEventListener("pointerdown", onPointerDown, passive);
  area.addEventListener("pointermove", onPointerMove, passive);
  area.addEventListener("pointerup", onPointerUp, passive);
  area.addEventListener("pointercancel", onPointerCancel, passive);
  area.addEventListener("lostpointercapture", onLostCapture, passive);
  area.addEventListener("pointerenter", invalidate, passive);
  area.addEventListener("pointerleave", onPointerLeave, passive);
  area.addEventListener("contextmenu", onContextMenu);
  area.addEventListener("selectstart", onSelectStart);
  area.addEventListener("dragstart", onSelectStart);
  window.addEventListener("blur", onWindowBlur);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("scroll", invalidate, { passive: true, capture: true });
  window.addEventListener("resize", invalidate, passive);

  return () => {
    unsubscribe();
    endPress(true);
    clearHover();
    restoreSelection();
    area.removeEventListener("pointerdown", onPointerDown, passive);
    area.removeEventListener("pointermove", onPointerMove, passive);
    area.removeEventListener("pointerup", onPointerUp, passive);
    area.removeEventListener("pointercancel", onPointerCancel, passive);
    area.removeEventListener("lostpointercapture", onLostCapture, passive);
    area.removeEventListener("pointerenter", invalidate, passive);
    area.removeEventListener("pointerleave", onPointerLeave, passive);
    area.removeEventListener("contextmenu", onContextMenu);
    area.removeEventListener("selectstart", onSelectStart);
    area.removeEventListener("dragstart", onSelectStart);
    window.removeEventListener("blur", onWindowBlur);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("scroll", invalidate, { capture: true });
    window.removeEventListener("resize", invalidate, passive);
  };
}

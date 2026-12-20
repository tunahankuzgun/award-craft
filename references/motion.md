# Motion

Motion is a way of communicating. Each animation needs a job. If it has no job, cut it.

## Jobs motion can do

- **Direct attention:** show the visitor where to look next.
- **Show a relationship:** make it clear which parts belong together, or how one state becomes another.
- **Set pace:** slow the visitor down for a moment, or speed them through a transition.
- **Reward an action:** confirm that a click, hover, or scroll did something.
- **Express character:** give the site a personality, such as calm, playful, or precise.

If an animation can't name one of these jobs, remove it.

## Timing and easing

- Micro-interactions (hover, press, focus): about 0.15 to 0.3 seconds.
- Reveals and entrances: about 0.8 to 1.2 seconds.
- Stagger between items in a group: about 0.05 to 0.12 seconds per item.
- Long, scroll-tied sequences: as long as the story needs, with clear pauses.
- Entering elements usually use ease-out. Leaving elements use ease-in. Elements that move across the screen usually use ease-in-out.
- Give each important moment its own easing curve. Name it in the code, such as `intro-settle` or `reveal-slow`, so the timing has a reason and can be changed as one unit.

### Easing and timing vocabulary

These are starting points. Tune them by eye, and on a real device.

| Token | CSS value | GSAP name | Starting duration | Used for |
|---|---|---|---|---|
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | `expo.out` | 0.8 to 1.2s | Reveals, entrances, intro handoff |
| `--ease-out-quart` | `cubic-bezier(0.25, 1, 0.5, 1)` | `power3.out` (close) | 0.15 to 0.3s for micro, 0.6 to 1s for others | Hover and focus, secondary entrances |
| `--ease-in-out-quint` | `cubic-bezier(0.83, 0, 0.17, 1)` | `power4.inOut` (close) | 0.8 to 1.2s | Moves across the screen, chapter changes |

- Don't use back or elastic eases on masked text. The overshoot is clipped by the mask and looks broken.
- Define these as tokens in `recipes/tokens.css`, and use the token name in code, not the raw curve.

## Frame-rate-independent smoothing

Per-frame lerps (`x += (target - x) * 0.1`) run at different speeds on 60Hz and 120Hz screens. Use a damping step based on elapsed time instead:

```js
// dt in seconds, clamped so a tab switch doesn't jump the value
const k = 1 - Math.exp(-lambda * dt);
x += (target - x) * k;
```

Starting values for `lambda`, which is the speed in 1/seconds:

- 3 to 6: cinematic, slow settle
- 8 to 12: snappy, responsive
- 15 and up: near-instant

See `recipes/damp.js` for the full helper.

## Amplitude

How far something moves matters as much as how fast. Size decides the amplitude.

- **Large shapes barely move.** A hero object that fills the screen reads as restless when it shifts more than a pixel or tilts more than a fraction of a degree in response to the pointer. Starting values: under about 1px of travel and under about 0.2° of rotation.
- **Small focal details move visibly.** An eye, a dot, or a small mark can glance about 6 to 8px and still feel calm. A slightly underdamped spring, one that overshoots a little and settles, makes it feel alive.
- **Measure, don't guess.** Take two captures with the pointer in different places, and compare the element's position between them. Write the displacement in px into DESIGN.md next to the value that produced it.
- **Tune in small steps.** When the owner says "too much" or "too little", change the amplitude by about a quarter to a half, not to zero or double, and measure again. Large swings make the next round overshoot the other way.

Pointer and touch input for these objects is covered in `references/interaction.md`.

## What to animate

- Animate `transform` and `opacity` where possible. They are the cheapest properties for the browser.
- Avoid animating layout properties like width, height, top, and left for anything that runs continuously.
- Use `will-change` sparingly, only on elements that are actively animating.
- **One driver per property.** Never let a CSS `transition` and a JavaScript tween drive the same property on the same element. The tween lags and then pops. Put the CSS transition on a wrapper or a child, or remove it.

## Entrances for grids and lists

- Give the first screen of a grid one entrance moment. All items visible on arrival move together, for example a short fade from slightly dim and soft to sharp. Do not run a separate wipe or slide on every tile.
- Items further down can use a lighter version of the same moment as they enter, or appear with no motion at all.
- A filter change is not an entrance. Animate the layout change itself (see the FLIP note in `references/techniques.md`), not a new reveal per item.

## Hidden start states

A reveal often starts with content hidden in CSS: a masked heading pushed down, a grid at zero opacity. If the script never runs, the content stays hidden.

- **Add a CSS failsafe.** A short CSS animation reveals the content after a delay unless JavaScript cancels it:

```css
[data-reveal-start] {
  opacity: 0;
  animation: reveal-failsafe 0.6s var(--ease-out-quart) 2.5s forwards;
}
@keyframes reveal-failsafe { to { opacity: 1; transform: none; } }
html.js-ready [data-reveal-start] { animation: none; opacity: 1; transform: none; }
```

```js
const items = [...document.querySelectorAll("[data-reveal-start]")];
// Did the failsafe already start? Then the visitor may have seen the content.
const failsafeRan = items.some((el) =>
  el.getAnimations().some(
    (a) => a.animationName === "reveal-failsafe" &&
      (a.effect.getComputedTiming().progress ?? 0) > 0 // null while still in its delay
  )
);
// Same task as the tweens: the CSS start state goes away,
// and gsap.from() writes its own start values before the next paint.
document.documentElement.classList.add("js-ready");
if (!failsafeRan && !isReducedMotion()) {
  gsap.from(items, { opacity: 0, yPercent: 20 /* ... */ });
}
```

- Add the class only once setup has succeeded, in the same task as the tweens. If setup throws, the failsafe still runs.
- If the failsafe has already started, leave the content as it is. Hiding it again and replaying the reveal reads as a blink.
- Under reduced motion, add the class and skip the tweens, so the content shows at once.
- **GSAP start-state gotcha.** If CSS hides an element with `transform: translateY(110%)` and the tween animates `yPercent`, GSAP can read the CSS value as pixels, and the element jumps. Remove the CSS start state (mark the element revealed) before the tween starts, and let the tween set its own start values in one unit system.

## GSAP and free plugins

Since GSAP 3.13 (April 2025), all plugins are free, including SplitText, ScrollSmoother, and MorphSVG. Import them the usual way:

```js
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
```

## Scroll-driven motion

- Tie motion to scroll position when the scroll is part of the story. This is called scrubbing. It makes the visitor feel in control.
- Use `IntersectionObserver` or GSAP ScrollTrigger to trigger reveals. Trigger once for simple reveals, and scrub only when the motion should follow the scroll.
- Map scroll progress to a timeline, then give each timeline segment a story beat.
- Smooth the input. Raw scroll values jump, and smoothing makes motion feel intentional. Use frame-rate-independent smoothing (see above) so the motion behaves the same at 60Hz and 120Hz.
- Let the visuals settle, not the page. When scrolling stops, a scroll-linked value may ease to its nearest meaningful state. Never move the page itself for the visitor: no scroll snapping on the vertical page, not even `proximity`. Proximity snapping can pull a short scroll back to where it started. To make a section feel like it arrives, pin it or settle its visuals instead.

### Scroll stories

A scroll story is a scene that changes as the visitor moves through chapters, such as a camera that travels through a room. Build it so that scroll position is the only state.

- **Derive, don't accumulate.** Compute the visible state from the current scroll position with a pure function. Never add up scroll deltas. A frame reached by scrolling forward, backward, by a deep link, or after a reload is then the same frame.
- **Two progress values.** The exact value, read straight from scroll, drives what a visitor or assistive technology relies on: the active chapter, `aria-current`, the URL hash, and which controls are live. A smoothed copy drives only the visuals.
- **One smoother.** If Lenis already smooths the page, don't damp the visuals again. Two smoothers stacked cause lag and a stall mid-move. With native scroll, damp once, in the visual controller (`recipes/camera-rail.js` does this).
- **Rest.** Snap the smoothed value to the exact one when they are close, so the loop stops.
- **State signature check.** Capture the visible state (a screenshot, or the camera pose and active chapter) at several scroll positions going forward. Capture the same positions going backward, by a direct jump, and after a reload at that depth. All four must match. A mismatch means some state came from history, not from position.

For the camera version, see `references/3d.md`, "Scroll-driven camera".

### CSS scroll-driven animations

`animation-timeline: scroll()` and `view()` with `animation-range` run on the compositor without JavaScript. They have been Baseline newly available since October 2026 (Chrome and Edge 115, Safari 26, Firefox 159). Wrap them in a feature query, so that content stays visible without support:

```css
@supports (animation-timeline: view()) {
  .reveal {
    animation: reveal-up linear both;
    animation-timeline: view();
    animation-range: entry 0% cover 35%;
  }
}
```

Declare `animation-timeline` after the `animation` shorthand. The shorthand resets `animation-timeline` to `auto`, so if it comes first the reveal silently stops working.

See `recipes/scroll-reveals.css` for the full set.

## Smooth scrolling

- Smooth scrolling changes how the page feels. Use it when it supports the concept, and make sure it doesn't break native behavior.
- Options: smooth in-page links only, or a library such as Lenis for inertia-based scrolling.
- Don't set `scroll-behavior: smooth` on `html`. It animates every scripted `scrollTo` too: the reset to the top after a route change, the refresh-to-top rule in `references/loaders.md`, per-frame glides, and the capture scripts, which then shoot mid-scroll. For smooth anchor links, pass `behavior: "smooth"` in the click handler, only when motion is allowed. Code that must land at once passes `behavior: "instant"`. Never combine it with Lenis.
- A link to a far chapter should not replay every chapter on the way. Cut to just before the target and glide the last stretch, or cut straight there. Any wheel, touch, or key input during a glide cancels it, and the visitor's scroll wins.
- Keep native scroll for text-heavy pages, search, and accessibility tools. Don't hijack scroll on forms or long reading areas.
- Make sure keyboard scrolling, page-up and page-down, and the scrollbar still work.
- Don't block the visitor from scrolling back up to content they missed.

Lenis facts to build on (see `recipes/lenis-gsap.js` for a working setup):

- Package: `lenis`. `autoRaf` is `false` by default, so you drive it yourself, for example from the GSAP ticker.
- `respectReducedMotion` defaults to `true`. Smoothing turns off when the visitor prefers reduced motion. Keep it on.
- Set `anchors: true` so in-page anchor links scroll smoothly too.
- Add `data-lenis-prevent` to nested scroll areas, such as menus, code blocks, and long text panels.
- Safari caps smooth scrolling at 60fps. Test the feel there, not only on Chromium.
- Smooth scrolling does not work over iframes, such as embedded maps and video players.
- CSS scroll-snap is not supported by Lenis. Lenis also smooths only the page, where snapping is off-limits. A sideways gallery in its own scroll container may use CSS snap, so give it `data-lenis-prevent`.

## Faces and held states

The rules below are for faces and characters: blinks, looks, and held expressions.

- A blink is an upper lid moving down, not an eye squashed flat. The lid's lower edge carries the lash line from the first frame, and becomes the closed line at the end. Nothing fades or pops in.
- Close faster than you open: about 150 to 200 ms to close and 200 to 300 ms to open for a normal blink. A deliberate slow blink takes about half a second each way.
- A state that holds (asleep, pressed, selected, completed) stays on screen far longer than the motion into it. Check each held state as a still, at full size.
- Verify facial motion with a contact sheet at fixed steps (0, 0.2, 0.4, 0.6, 0.8, 1). Every frame must look like a plausible position. If two frames for different states are identical, the capture is wrong, not the animation.

## Reduced motion

Every sequence needs a reduced-motion version.

- Read `prefers-reduced-motion: reduce`. In GSAP, use `gsap.matchMedia()` so the full timeline is only built when motion is allowed:

```js
const mm = gsap.matchMedia();
mm.add({
  reduce: "(prefers-reduced-motion: reduce)",
  ok: "(prefers-reduced-motion: no-preference)",
}, (ctx) => {
  const { reduce } = ctx.conditions;
  if (reduce) return; // set final states here, with no travel
  // build the full timeline here
});
```

The visitor override is not a media query, so `matchMedia` alone misses it. Also call `onMotionPreferenceChange()` from `recipes/motion-preference.js`, and rebuild in the new mode when it fires.

- Keep the meaning, drop the movement. A slide-in can become a fade. A camera fly-through can become a cut between stills. A parallax layer can stay still.
- Remove looping, flashing, and spinning animations completely.
- Offer a visitor-facing setting that can override the system default, with a clear label and a way to change it back. See `recipes/motion-preference.js`.

## Loops, marquees, and auto-moving content

- Content that moves or updates by itself for more than 5 seconds needs a way to pause, stop, or hide it (WCAG 2.2.2). Provide a visible pause control.
- `recipes/marquee.js` pauses when the visitor presses its pause control, while the pointer or focus is inside the strip, and while the strip is off-screen (it uses an `IntersectionObserver`). Its button shows the state in the visible label: "Pause marquee" while moving, "Play marquee" while paused. Because the label carries the state, the button has no `aria-pressed`. Loops built on `createTicker` from `recipes/damp.js` pause when the tab is hidden.
- The jitter in `recipes/grain.css` is finite: four 1-second cycles, then it rests on a static frame.
- No content may flash more than three times per second (WCAG 2.3.1).

## Motion and performance

- Pause off-screen animations with `IntersectionObserver`. `recipes/dom-gl-sync.js` does this for its images: it measures and draws only the images near the viewport, and its loop stops when none are near. Any other loop you add must do the same.
- Pause when the tab is hidden. `createTicker` in `recipes/damp.js` already does this through `document.hidden`. A loop written without it must check `document.visibilityState` itself.
- Keep the main thread free. Heavy work during an animation causes jank.
- Test on a mid-range phone. Smooth on a laptop doesn't mean smooth everywhere.

## Scroll must not move the picture sideways

Visitors read a clip edge, wipe, cut line or mask edge that moves sideways with scroll as the page breaking ("the filter slides left and right"). Scroll position must never drive such an edge sideways across an image.

- Scroll may drive vertical travel, opacity, scale, and text rolling inside a pinned stage.
- Moving whole panels sideways in a pinned horizontal section (`recipes/horizontal-pin.js`) is allowed. The panels move as units. No clip edge slides across an image.
- An image that opens evenly from the center or from a vertical slit (`.reveal-clip` in `recipes/scroll-reveals.css`) is allowed. No single edge travels across the picture. A one-sided horizontal wipe is not.
- A horizontal reveal (cut line, wipe, clip edge) is driven by the visitor's drag, a key, a button, or a one-time play on entry. Never by scroll position.
- A one-time play on entry stops when the visitor has interacted or has chosen a mode, and never plays when the page opens in a non-default mode (for example from a `?mode=` URL).
- Scene animations that "close" something (a clapper, a door, a lid) reverse when the visitor scrolls back up past the scene, and play again on re-entry. A one-shot that stays closed reads as stuck.

## Generic motion to avoid

Every element that fades up on scroll is the most common generic tell. The same motion on every heading, card, and image says nothing about the concept. Let each element's motion come from its job and its motif. See `references/anti-generic.md`.

## Motion checks

- Can you say the job of each animation in one sentence?
- Does the motion repeat a motif from the motif ledger?
- Does each animation use a named easing token, not a one-off curve?
- Does the pace change with the story, or is everything the same speed?
- Does the reduced-motion version still tell the story?
- Is there a moment of stillness after the big ones?
- Were pointer-driven amplitudes measured from captures, and written down?
- Does every hidden start state still reveal its content with JavaScript off?

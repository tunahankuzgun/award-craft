# Signature Technique Catalog

Pick techniques from the concept and the story beats. Never pick the concept from the techniques. A site uses a handful of these, not all of them.

Each technique uses the same block:

- **Job:** what it does for the visitor.
- **Fits concepts like:** the kinds of concept it supports.
- **Cost:** low, medium, or high, with the reason.
- **Reduced motion:** the version to build.
- **Touch/mobile:** what changes on touch screens.
- **Avoid when:** when not to use it.
- **Fails as:** the two or three symptoms a screenshot, a contact sheet, or a phone test shows when the technique is built wrong, each followed by its usual cause. Write the symptom first. The critique loop can then map a defect it sees back to the technique and its cause.
- **Recipe:** the starter file, if one exists.

Costs are rough guides for planning. Measure on a mid-range phone.

## Masked line reveal

- **Job:** Reveal a headline one line at a time from behind a mask, so it reads as a deliberate sentence.
- **Fits concepts like:** calm, precise, editorial, slow.
- **Cost:** Low. The text is split once, after fonts load.
- **Reduced motion:** Leave the text as authored. It is not split, faded, or moved. The recipe does nothing under reduced motion.
- **Touch/mobile:** Same effect. Reduce the stagger on small screens.
- **Avoid when:** Body paragraphs. Splitting long text hurts reading and screen readers.
- **Fails as:** Lines jump on the frame after the reveal ends: the split ran before fonts loaded, so line breaks changed. Descenders clipped during the rise: the mask has no padding.
- **Recipe:** `recipes/split-reveal.js`

## Clip-path image reveal on scroll

- **Job:** Open an image from a narrow slit or corner into full frame as it enters, to mark a moment of arrival.
- **Fits concepts like:** editorial, architectural, slow, cinematic.
- **Cost:** Low to medium. Clip-path animation repaints, so keep few on screen at once.
- **Reduced motion:** Show the image in its final frame.
- **Touch/mobile:** Same. Trigger on section entry.
- **Avoid when:** Many images in a grid. The effect becomes noise. Never drive a one-sided horizontal wipe from scroll; open evenly from the center, or vertically (`references/motion.md`, "Scroll must not move the picture sideways").
- **Fails as:** The image edge slides sideways as the visitor scrolls: a one-sided wipe tied to scroll. Scrolling feels heavy: too many clip-path paints at once. The image stays hidden when the page loads below it: no start-state failsafe.
- **Recipe:** `recipes/scroll-reveals.css`

## Scroll-driven CSS reveals

- **Job:** Tie a simple reveal to scroll position without JavaScript.
- **Fits concepts like:** almost any concept that needs light entrances.
- **Cost:** Low. Transform and opacity run well.
- **Reduced motion:** Remove the animation inside `prefers-reduced-motion`.
- **Touch/mobile:** Same.
- **Avoid when:** The reveal must sync to a JavaScript timeline. Wrap the effect in `@supports` and keep content visible by default.
- **Fails as:** Content stays invisible in an unsupported browser: the hidden start state isn't inside `@supports`. The reveal finishes before it is seen, or never ends: the animation range is wrong for the element's position.
- **Recipe:** `recipes/scroll-reveals.css`

## Smooth scroll

- **Job:** Give scroll weight and inertia, so the page feels like one continuous surface.
- **Fits concepts like:** slow, heavy, cinematic, tactile.
- **Cost:** Low to medium. It runs a per-frame loop, so drive it from the GSAP ticker.
- **Reduced motion:** The recipe never creates Lenis when the visitor prefers reduced motion, so native scrolling is used. Confirm that in testing.
- **Touch/mobile:** Native touch scrolling is often better. Test before adding smooth scroll on touch.
- **Avoid when:** Text-heavy pages, forms, or long reading areas. Never block keyboard paging or the scrollbar.
- **Fails as:** Space and Page Down stop working, or a nested scroll area won't scroll: the library captures input it should leave alone. The page feels laggy: Lenis runs on its own loop, not the GSAP ticker. Touch scrolling lags behind the finger: touch smoothing (`syncTouch`) was turned on. Leave touch native.
- **Recipe:** `recipes/lenis-gsap.js`

## Pinned horizontal section

- **Job:** Turn a series of panels into a sideways journey while the page scrolls down.
- **Fits concepts like:** portfolios, processes, timelines, one chapter made of steps.
- **Cost:** Medium. A pin plus a scrubbed transform. Test section heights on mobile.
- **Default layout:** Stacked. Without JS, under reduced motion, and below 900px, every panel sits in a normal vertical flow. Nothing is hidden.
- **Reduced motion:** Stacked. `initHorizontalPin()` does not pin when the visitor prefers reduced motion.
- **Touch/mobile:** Stacked below 900px. A wide touch screen does get the pin, so test the scroll on touch.
- **Avoid when:** Panels hold lots of text, forms, or content that must be compared side by side. Keep at most one or two pinned sections per page.
- **Fails as:** Panels stay hidden or the page ends early: section height doesn't match the pin length. A white strip shows at the edge: horizontal padding on the pinned section. Mobile shows a dead band: the stacked layout kept a tall `min-height`.
- **Recipe:** `recipes/horizontal-pin.js`. The pin is applied only on wide screens with motion allowed, when `initHorizontalPin()` adds `is-pinned`. Focusing a panel link scrolls the page to that panel's place on the pin, so every link stays reachable by Tab. Copy the CSS from the recipe header into the project. Keep the pinned section free of horizontal padding.

## Cursor-following hover image list

- **Job:** Show a preview image beside the cursor as the visitor moves through a list of titles.
- **Fits concepts like:** portfolios, indexes, credits, project lists.
- **Cost:** Low. Preload the images.
- **Reduced motion:** Show a static preview when the item gets keyboard focus.
- **Touch/mobile:** Only for `(hover: hover) and (pointer: fine)`. On touch, the title links straight to the item.
- **Avoid when:** The preview is the only way to reach the content. Keyboard focus must show the same preview.
- **Fails as:** The preview pops in blank for a moment: images weren't preloaded. It covers the title under the cursor or blocks the click: no `pointer-events: none`. It never shows for keyboard users: no focus path.
- **Recipe:** `recipes/hover-reveal.js`

## Magnetic buttons and cursor follower

- **Job:** Give the cursor weight. Buttons pull slightly toward the pointer, and a follower says what a press or drag will do when the native cursor can't.
- **Fits concepts like:** playful, tactile, magnetic.
- **Cost:** Low.
- **Reduced motion:** No pull. Keep any state change that carries meaning.
- **Touch/mobile:** Skip on touch. Nothing is lost, because the effect has no touch job.
- **Avoid when:** The follower has no job. Its label must add information the native cursor doesn't (drag, play, a count, a direction), or it is cut. A plain "link" or "View" label adds nothing; see the cursor label row in `references/anti-generic.md`.
- **Fails as:** The follower trails far behind the pointer: damping is too heavy. It stays stuck at the edge of the window or on a touch screen: no hide state. The button pulls so far it shifts layout or misses the click: the pull isn't clamped, or it moves the button's own box instead of an inner layer.
- **Recipe:** `recipes/pointer-effects.js`

## Fill wipe on buttons

- **Job:** Rewards a hover or focus with a fill that sweeps across the control.
- **Fits concepts like:** Light, liquid, ink, a reveal.
- **Cost:** Low. One extra layer per button.
- **Reduced motion:** Swap the fill instantly.
- **Touch/mobile:** Shows on press or focus, never as the only signal.
- **Avoid when:** Every control would have it. Keep it to the main calls to action.
- **Fails as:** The label is hard to read halfway through the sweep: its color flips under the fill. The fill misses the rounded corners of a pill: a skewed layer. Touch shows no state: it relies on hover alone.
- **Build note:** Don't flip the label color while the fill passes under it. Mid-sweep, part of the label sits on each color, and one of them fails contrast. Put a copy of the label inside the fill layer, marked `aria-hidden="true"` and in the contrasting color, and reveal the layer with an animated `clip-path`. Don't translate it, so the copy stays aligned. A skewed layer at `inset: 0` misses the rounded corners of a pill; the clip-path wipe avoids that.

## Scroll-velocity skew

- **Job:** Lean wrappers with scroll speed, to show energy and direction.
- **Fits concepts like:** kinetic, energetic, playful.
- **Cost:** Low to medium. It updates every frame, so the value is damped.
- **Reduced motion:** No skew. Do not set the transform at all.
- **Touch/mobile:** Same, at a lower amplitude. `getScrollVelocity()` returns 0 when native scrolling is in use, so the skew only works where Lenis runs. Test it on a phone.
- **Avoid when:** Body text. Skew hurts reading. Apply it to wrappers, not to the text itself.
- **Fails as:** The page leans and stays tilted after scrolling stops: the value isn't damped back to 0. Nothing happens on a phone or with smooth scroll off: `getScrollVelocity()` is 0 without Lenis. Derive velocity from scroll position over time if the skew must work there. Text looks blurry or reads badly: skew sits on the text, not a wrapper.
- **Recipe:** `recipes/lenis-gsap.js` (for `getScrollVelocity()`) and `recipes/damp.js` (for `damp()` and `clamp()`). Neither recipe implements skew. The snippet below is the whole pattern.

  ```js
  import { gsap } from "gsap";
  import { getScrollVelocity } from "./recipes/lenis-gsap.js";
  import { clamp, damp } from "./recipes/damp.js";
  import { isReducedMotion } from "./recipes/motion-preference.js";

  const setSkew = gsap.quickSetter(document.querySelector("[data-skew]"), "skewY", "deg");
  let skew = 0;
  gsap.ticker.add((_, delta) => {
    // Read the setting on each frame, so a change at runtime takes effect at once.
    if (isReducedMotion()) {
      if (skew !== 0) setSkew((skew = 0)); // motion off: snap flat, no easing
      return;
    }
    const target = clamp(getScrollVelocity() * 0.05, -8, 8); // about ±8deg; tune 0.05
    skew = damp(skew, target, 6, delta / 1000); // eases back to 0 when scrolling stops
    setSkew(skew);
  });
  ```

  Read the setting when the effect runs, not once at startup. A visitor can turn motion off halfway down the page. The snippet reads it on each frame. Effects that build triggers or tweens subscribe with `onMotionPreferenceChange()`, then kill them and rebuild them in the new mode or set their end state.

## WebGL image planes synced to DOM, with distortion

- **Job:** Keep real HTML images and text in the page, and draw the images as textured planes in WebGL so they can warp, ripple, or distort on scroll or hover.
- **Fits concepts like:** liquid, glassy, material, photographic.
- **Cost:** High. One renderer, shared textures, and a capped pixel density.
- **Reduced motion:** Show the flat image, with no distortion.
- **Touch/mobile:** Keep the distortion at lower intensity and resolution. Test on a mid-range phone.
- **Off-screen:** Pause the render loop when the canvas leaves the viewport, and when the tab is hidden.
- **Avoid when:** The images are the only content, or there is no non-WebGL fallback.
- **Fails as:** Planes drift off their images during scroll: the sync lags the DOM position. Images look soft or too dark: texture size, color space, or pixel density is wrong. A blank gap appears with WebGL off: no flat image fallback.
- **Recipe:** `recipes/dom-gl-sync.js`

## Marquee

- **Job:** A continuous horizontal band of text or logos that sets a rhythm and a voice.
- **Fits concepts like:** confident, fast, poster-like. Works well as a divider.
- **Cost:** Low. The motion is a `transform` on the track only.
- **Without JS:** A static, horizontally scrollable line. The region takes keyboard focus and scrolls with arrow keys and the scrollbar. The duplicate copy and the pause button are hidden. Nothing moves.
- **With JS and motion allowed:** `initMarquee()` sets `data-animated`, shows the duplicate copy (`aria-hidden`, inert) and the pause/play button, whose visible label changes between "Pause marquee" and "Play marquee" (no `aria-pressed`), and drives the track with the ticker. The track moves, so the region is not keyboard-scrollable in this state; keyboard users use the pause button. Hover on the track pauses it. Focus pauses it only when the track contains focusable items. Repeat the group as needed so short content never shows a gap.
- **Reduced motion:** Stays static, scrollable, and keyboard-focusable. The copies are removed, the button stays hidden, and the ticker never runs.
- **Touch/mobile:** Same as above. Touch has no hover, so the pause button is the main control on touch.
- **Off-screen:** Pause the motion when the marquee leaves the viewport, with an IntersectionObserver that stops the ticker the way hover does. The tab-hidden pause is already built into `createTicker`.
- **Avoid when:** The marquee carries key information. It must decorate with a job, not be the only place the copy appears.
- **Fails as:** A gap opens at the loop point: the repeated group is shorter than the viewport. The band keeps moving with no way to stop it: no pause control. It runs while off-screen or in a hidden tab: nothing watches visibility.
- **Recipe:** `recipes/marquee.css`, `recipes/marquee.js`

## Grain overlay

- **Job:** Add a physical texture over the page, so flat color feels printed or filmed.
- **Fits concepts like:** tactile, analog, editorial, cold or warm moods.
- **Cost:** Low if rasterized once. High if a full-screen SVG filter runs every frame.
- **Reduced motion:** Static grain. The optional jitter (`grain--animated`) is opt-in. It runs only when motion is allowed, and it stops after about 4 seconds, which keeps it under the 5-second limit for moving content in WCAG 2.2.2.
- **Touch/mobile:** Same.
- **Avoid when:** Text is small or low contrast. Grain reduces legibility.
- **Fails as:** The page scrolls at a few frames per second: a live full-screen SVG filter. Visible tiling or banding: the tile is too small or too regular. Small text looks dirty: the grain is too strong over it.
- **Recipe:** `recipes/grain.css`

## Page transitions

- **Job:** Carry the visitor from one page to the next as one continuous motion, so the site feels like one place.
- **Fits concepts like:** multi-page sites, case studies, catalogs.
- **Cost:** Medium. The model choice matters. See `references/transitions.md`.
- **Reduced motion:** Crossfade or instant.
- **Touch/mobile:** Same. Keep it under one second.
- **Avoid when:** The site is a single page. Use scenes instead.
- **Fails as:** The new page opens mid-scroll or shows the old title: scroll and focus aren't reset on arrival. A flash of the old page appears: the swap ran before the new content was ready. Back lands at the top: the reset to the top also ran on back and forward navigation.
- **Recipe:** `recipes/view-transitions.css`, `recipes/view-transitions.js`, and `references/transitions.md`

## Loader with real progress

- **Job:** Show the concept in the first second, show honest progress while the first content loads, then hand off to the first scene.
- **Fits concepts like:** every site with an intro.
- **Cost:** Low to medium.
- **Options:** `el`, `tasks`, `minMs`, `maxMs`, `onProgress`, `onExit`, `statusEl`, `storageKey`, `target`, and `onBeforeHide`. A button with `[data-loader-skip]` inside `el` skips the wait. `maxMs` caps the wait for tasks and the minimum hold, so a slow network cannot hold the visitor longer. `onExit` can add at most 1.2 seconds, because the recipe caps it at 1200 ms.
- **Reduced motion:** No minimum hold (`minMs` is 0), so the loader ends when the tasks settle or at `maxMs`. `onExit` is skipped. The intro ships with `hidden` in the markup, so a visitor without JS never sees it. `runLoader` removes `hidden` when it starts and sets it again when it finishes: all tasks settled, `maxMs` reached, or the visitor skipped.
- **Skip:** Ends the wait at once, including during the minimum hold and the exit animation. When the intro hides with focus inside it (for example on the skip button), focus moves to `target`. If `target` is not focusable, the recipe adds `tabindex="-1"` to it.
- **Touch/mobile:** Same.
- **Avoid when:** The loader waits for the whole site, or it has no exit when a load fails.
- **Fails as:** The loader hangs on a slow or failed load: no `maxMs` cap. The first paint shows raw HTML before the intro: the intro isn't in the initial markup. Focus is lost after it hides: no target to move to.
- **Recipe:** `recipes/loader.js`

## Text scramble and counter

- **Job:** Change characters or numbers in a controlled way, to show a state change or a value.
- **Fits concepts like:** technical, glitch, data, precise.
- **Cost:** Low.
- **Reduced motion:** Show the final text.
- **Touch/mobile:** Same.
- **Avoid when:** Long text. It hurts reading. Use it on labels and short values.
- **Fails as:** Digits shift sideways while counting: no tabular figures. A screen reader reads random characters: the final text isn't available. The layout jumps when the text settles: the box width isn't fixed.
- **Recipe:** None. Use GSAP's ScrambleTextPlugin, or a small custom loop.

Keep the final text available to screen readers, either as an `aria-label` or as visually hidden text. Use `font-variant-numeric: tabular-nums` on counters so the digits don't shift.

## Variable-font axis animation

- **Job:** Change weight, or another axis, as the visitor moves through a moment. This shifts the tone without moving the layout.
- **Fits concepts like:** typographic, editorial, expressive.
- **Cost:** Low to medium. It needs a variable font whose license covers the use.
- **Reduced motion:** Set the final value.
- **Touch/mobile:** Same.
- **Avoid when:** The axis changes the width of wrapping text. Animate weight, not width, because width changes reflow the lines.
- **Fails as:** Lines rewrap and the page below jumps while the axis changes: width or weight alters line breaks. Text snaps to a fallback shape: the variable file isn't loaded yet. Flicker on slow phones: an animated axis repaints large text.
- **Recipe:** None.

## Sound

- **Job:** Add a layer of feedback or atmosphere that matches the motifs.
- **Fits concepts like:** immersive, sensory, music, product.
- **Cost:** Low to medium. Audio adds weight, so compress it.
- **Reduced motion:** Sound is not a motion setting. Do not tie it to reduced motion. It gets its own control.
- **Touch/mobile:** Mobile browsers need a user gesture before audio can start.
- **Avoid when:** The site may be used in public or at work, and there is no obvious way to stop the sound.
- **Fails as:** Audio plays on load, or nothing plays on a phone: it started without a user gesture. A visitor can't silence it: no mute toggle, or it is on by default. A second sound stacks on the first: no guard against restarts.
- **Recipe:** None. Use Web Audio or Howler. Start audio only after a user gesture. Provide a visible mute toggle with `aria-pressed`, off by default.

## 3D scene

- **Job:** Show what flat layout can't: depth, a physical object, or a space to move through.
- **Fits concepts like:** objects, places, products, a concept object.
- **Cost:** High. Set budgets early, use one renderer, compress models, and pause off-screen rendering. See `references/3d.md`.
- **Reduced motion:** A still render, or a still frame of the scene.
- **Touch/mobile:** Replace hover-driven control with drag or tap. Test frame rate on a real phone.
- **Avoid when:** The scene doesn't carry a story beat. Don't add 3D to decorate a hero.
- **Fails as:** Colors look washed out or too dark: color space or tone mapping is wrong. The phone gets hot and drops frames: no budget, high pixel density, or a loop that never rests. Reload shows a blank canvas: the scene wasn't set up for off-screen or lost context.
- **Recipe:** `recipes/surface.js` and `recipes/studio.js` for the material and light of any object made in code, and `recipes/forms.js` for soft forms and thin sheets. See `references/modeling.md` and `references/3d.md`.

## Camera path through a 3D scene on scroll

- **Job:** Move the visitor through a space, one chapter per shot, while the text stays real HTML and scroll stays native.
- **Fits concepts like:** places, buildings, products shown from several sides, explorable stories told in chapters.
- **Cost:** High. A live scene, plus a measured loop that must rest when nothing changes. Author each shot and test the path between them, not only the keys.
- **Reduced motion:** No travel. Each chapter shows its authored shot as a still. The camera cuts when the active chapter changes, or the canvas crossfades in opacity.
- **Touch/mobile:** Give each chapter a mobile override. A portrait window usually needs the camera further back or a wider FOV. Test on a real phone, with the browser bar showing and hidden.
- **Avoid when:** The chapters differ only by copy: six dolly-ins aren't six scenes. Also avoid it when the visitor must read along with fast movement, or when the scene can't hold 60 fps on a mid-range phone.
- **Fails as:** The camera cuts or swings oddly between shots: only keys were tested, not the path. The subject is cropped or tiny on a phone: no mobile override. The text sits over the subject: copy and shot weren't planned together. The loop keeps running at rest: the smoothed value never snaps to the exact one.
- **Recipe:** `recipes/camera-rail.js`. Principles are in `references/3d.md`, "Scroll-driven camera", and `references/motion.md`, "Scroll stories".

Choose one renderer per scroll story: scrubbed video, image sequence, live 3D, or HTML and CSS layers. Don't mix them in one story. The seams show and the costs add up.

## Scrubbed video or image sequence

- **Job:** Let scroll play a rendered film. The picture can have a quality that live 3D can't reach on a phone: heavy lighting, simulation, a finished render.
- **Fits concepts like:** product reveals, a made object turning, a fixed film-like sequence with one authored route.
- **Cost:** Medium to high, mostly in weight. For video, encode with frequent keyframes (a short GOP) and fast-start, so seeking is instant. Coalesce seeks into one per animation frame. Show a poster frame first. Cap the resolution for phones. For an image sequence, use a sprite sheet or numbered frames drawn to a canvas. Preload the first frames near the start, and budget the total weight.
- **Reduced motion:** No scrubbing. Show the key stills, one per chapter, with the same text.
- **Touch/mobile:** Serve a smaller file or fewer frames. Test seek speed on a real phone, since seeking in long video is often where it stutters.
- **Avoid when:** The visitor needs to read along with the movement, or the weight is over the budget. Never drive a sideways wipe or mask edge across the picture with scroll. See `references/motion.md`, "Scroll must not move the picture sideways".
- **Fails as:** The picture stutters or lags behind the scroll: seeks pile up, or keyframes are too far apart. A black or empty frame shows at the start: no poster. Reloading mid-page shows the wrong frame: the frame was tied to time, not scroll position.
- **Recipe:** None. Use the same scroll-position-only rule as the camera path: the frame is a pure function of scroll, whatever the entry point.

## Particle shape that forms a mark

- **Job:** A field of points settles into a logo, glyph, or emblem, so the mark feels made of the concept's material rather than placed on the page.
- **Fits concepts like:** gathering, swarming, assembling, signal from noise, anything whose concept object is many small parts.
- **Cost:** Medium. Sample the mark's image alpha once into target points (draw it to an offscreen canvas, keep pixels above an alpha threshold on a grid). Each point runs a spring-damper toward its target, plus a small ambient drift. Canvas 2D usually handles a few thousand points, so it often needs no WebGL; test the frame rate on a mid-range phone. One canvas, one loop, capped pixel density.
- **Reduced motion:** Draw the settled frame once: every point at its target, no drift, no interaction.
- **Touch/mobile:** Fewer points and a smaller canvas. Interaction follows `references/interaction.md` (tap and long-press, never a touch-only drag over the page).
- **Avoid when:** The mark needs fine detail or text that points can't hold, or the shape is a portrait. Faces built from particles rarely read as the person.
- **Fails as:** The mark is blurry or offset after a resize: targets were sampled before fonts or images loaded, or never resampled. A static logo flashes, then swaps to particles: a stand-in was shown first. The phone drops frames: too many points.
- **Recipe:** None for the particles. `recipes/damp.js` for the loop and `spring()`, `recipes/press-gestures.js` for input.

Without JS, show a static image of the mark in `<noscript>`. With JS, the particles are the first thing shown: never show a static stand-in and then swap it for the particles in front of the visitor, because it reads as a glitch. On multi-page or SPA sites, one persistent canvas can form the mark on the home page and relax into a quiet ambient field elsewhere. See `references/frameworks.md`.

## Press, hold and pulse on a signature object

- **Job:** Let the visitor play with the signature object: it notices the pointer, gathers or holds under a press, and rings or pulses on a second input.
- **Fits concepts like:** tactile, alive, magnetic, instrument-like, any concept with a physical object at its centre.
- **Cost:** Low for the input layer. The response costs whatever the object's renderer costs; drive it from the existing loop.
- **Reduced motion:** No interaction. Static frame, native context menu and selection, hints hidden.
- **Touch/mobile:** Tap for the impulse, long-press with the finger still for the hold. Vertical swipes keep scrolling the page.
- **Avoid when:** The response is the only path to content or settings. Add a visible control instead. Avoid scattering or "explode" responses as the default; attraction usually reads better.
- **Fails as:** Page scroll stops or the context menu is dead outside the object: the override isn't scoped to its area. The object stays held after the finger lifts: no release on `pointercancel` or blur. Hints name a gesture that doesn't exist on touch.
- **Recipe:** `recipes/press-gestures.js`. Mapping, scoping, hints and amplitude are in `references/interaction.md`.

## Filterable masonry grid

- **Job:** Show many images of mixed shapes as one calm wall, and let the visitor narrow it by category without losing their place.
- **Fits concepts like:** photography, archives, collections, portfolios.
- **Cost:** Medium. Place items row-first: each item goes into the currently shortest column, so DOM order, reading order and visual order match. CSS `columns` fills top to bottom, one column at a time, and reshuffles everything on filter. Animate filter changes with FLIP (GSAP Flip, or by hand: measure, change, invert, play). Use one shared aspect-ratio function, so the same photo crops the same way on every page.
- **Reduced motion:** Filters change instantly. No FLIP travel, no entrance.
- **Touch/mobile:** Two columns at about 390 px, not one: a single column makes a very long page. Filter buttons sit on one line, or in a horizontally scrollable row. Captions in the text face so they wrap instead of truncating.
- **Avoid when:** There are fewer than about eight items, or the order is the story. Use a sequence instead.
- **Fails as:** Reading order jumps between columns and the filter reshuffles the whole wall: items were placed with CSS `columns`. One photo crops differently on two pages: no shared aspect function. The phone page is endless: one column.
- **Recipe:** None. Use `recipes/scroll-lock.js` for the lightbox.

Give the first screen one entrance moment, such as every visible image going from slightly dim and soft to sharp together, not a separate wipe or rise on every tile. On hover, mark only the hovered item (a frame, a zoom of about 1.04 or less, or corner marks when the concept supplies them, such as a viewfinder; see the corner brackets row in `references/anti-generic.md`); do not dim every other item as a default. Without JS, the grid is visible in DOM order (a simple CSS grid is fine), and any hidden start state has a CSS failsafe so images appear if JS never runs.

## Tilt card with sheen

- **Job:** Give one image, usually a portrait or a product, a physical presence: it tilts toward the pointer and catches light.
- **Fits concepts like:** personal, tactile, print, collectible.
- **Cost:** Low. Map the pointer to a tilt of about 8° or less, damp it, and move a soft highlight with the pointer. Optional: grayscale to color on hover. Run the loop only while the pointer is over the card or still settling.
- **Reduced motion:** No tilt and no moving sheen. The color change may stay as a short fade.
- **Touch/mobile:** No tilt. Show the image flat, in color if the color change carries meaning.
- **Avoid when:** The card holds text that must be read while it moves, or there are many of them on one screen.
- **Fails as:** The card keeps shimmering after the pointer leaves: the loop never stops once settled. The image feels loose or nauseating: the tilt is far past about 8° or undamped. A still sheen shows on touch: no hover gate.
- **Recipe:** None. `recipes/damp.js` for the smoothing, gated by `recipes/motion-preference.js`.

## Implementation notes

- **SplitText.** Import from `gsap/SplitText`. All GSAP plugins are free as of GSAP 3.13. Use the `SplitText.create` form, for example:

  ```js
  SplitText.create(el, {
    type: "lines",
    mask: "lines",
    autoSplit: true,
    onSplit(self) {
      return gsap.from(self.lines, { yPercent: 100, duration: 1, ease: "expo.out", stagger: 0.08 });
    },
  });
  ```

  At tight line-height the mask clips descenders. `recipes/split-reveal.js` pads each mask (`pad`) to keep them.

  Do not put `text-wrap: balance` on split text. It interferes with line measurement.
- **Clip reveals.** Animate `clip-path: inset()`. It is paint-heavy, so keep few on screen at once.
- **Hover image.** Use only for `(hover: hover) and (pointer: fine)`. Preload the images. Set `pointer-events: none` on the preview.
- **Skew.** Clamp to about plus or minus 8 degrees, as in the snippet above. Apply it to wrappers.
- **Marquee.** The duplicate group is `aria-hidden="true"` and `inert`, so its copies are not read twice or focused. Hover on the track pauses the motion. Focus pauses it only when the track contains focusable items. Keyboard users use the pause/play button, which stays available (WCAG 2.2.2).
- **Grain.** Rasterize the noise once into a small tile. Never use a live full-screen SVG filter.
- **Scroll-driven CSS.** Wrap in `@supports`. Content is visible by default, and the animation applies only when supported.
- **Lenis.** Use the `lenis` package. The older `@studio-freight/lenis` package is deprecated.
- **CSS transitions and GSAP.** One driver per property; see `references/motion.md`.
- **GSAP Flip.** `import { Flip } from "gsap/Flip"` and `gsap.registerPlugin(Flip)`. Call `Flip.getState(items)`, change the layout, then `Flip.from(state, { duration, ease, absolute: true })`. Under reduced motion, change the layout without the `Flip.from` call.
- **Particle targets.** Sample the mark at the canvas's display size, after fonts and images load, and resample on resize. Keep the point arrays typed (`Float32Array`) and update them in one loop.
- **Scroll lock.** Overlays lock with `recipes/scroll-lock.js`. Add `scrollbar-gutter: stable` on `html` so the page width does not change behind the overlay.

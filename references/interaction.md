# Interaction

How a signature object answers the visitor's input. A signature object is any interactive hero object: a mark built from particles, a 3D model, an SVG illustration, a type mark. This file covers hover, primary click and hold, secondary click, tap, long-press, drag and keyboard, and how to add them without breaking what the page already does.

The starter code is `recipes/press-gestures.js`. Motion values come from `references/motion.md`, and `spring()` in `recipes/damp.js` gives the "alive" response.

## Map inputs to responses

Give each input at most one response, and give the object only the inputs it needs. Most objects need hover and one press response. Write the mapping in DESIGN.md section 14 (Interactions): input, response, touch version, keyboard version, reduced motion.

| Input | Fits when | Touch counterpart | Keyboard counterpart |
|---|---|---|---|
| Hover / pointer move | The object should notice the visitor: a glance, a lean, a shimmer near the pointer. Low commitment, always reversible. | None. Touch has no hover. Use a short idle loop or the tap response instead, never a hover-only reveal of content. | Focus on a related control, or nothing if it is decorative. |
| Primary click (quick) | A single, clear result. Usually best left to links and buttons. On a decorative object, a quick click often does nothing, so a hold can own the press. | Tap. | Enter or Space on a visible button. |
| Primary press-and-hold | The visitor gathers, pulls, charges, or holds something in place. The response lasts while the button is down and settles back on release. | Touch long-press, own timer, finger kept still. | A button that does the same, if the result means something. |
| Secondary click | An extra, playful response for people who explore. Only inside the object's area. | Tap or long-press, whichever is free. Do not rely on touch `contextmenu`. | None needed if decorative. |
| Tap | One short impulse: a ripple, a pulse, a ring. | It is the touch input. | Same as primary click. |
| Touch long-press | The touch version of a hold. Works while the finger stays still. | — | Same as press-and-hold. |
| Drag | The object can be turned, moved, or scrubbed, and the visitor expects to move it. | Only with `touch-action: none` on the object, which takes page scrolling away from that area. Keep the area small, or skip drag on touch. | Arrow keys on a focused control, if the result means something. |
| Stroke | The visitor strokes, wipes, or scratches across the object: a deliberate sweep. See Strokes and sweeps below. | Horizontal travel per move, with `touch-action: pan-y`. | A button with the same effect. |
| Keyboard | Anything the visitor needs. | — | Every meaningful action has a visible, focusable control. |

- **Choose the mapping with the owner.** There is more than one good answer. Show two or three mappings, as a short table or a rendered sheet, and let them pick. Do not decide alone and do not ship four responses because they were easy to add.
- **Prefer responses that attract.** Gathering toward the pointer, following it, leaning in, or ringing like a struck object usually feels better than scattering, fleeing, or exploding away. A response that destroys the shape reads as damage, not play.
- **One response per input.** If a quick click and a hold both do something, the visitor can't predict which one they will get.

## Discoverability

- **One short hint per input type.** Show the mouse hint with `@media (hover: hover) and (pointer: fine)` and the touch hint otherwise. Example: "Hold to gather. Right-click to ring." on desktop and "Tap to ring. Press and hold to gather." on touch.
- **Show hints only where the interaction is live.** Hide them under reduced motion and without JS. Render the hint from JS, or keep it `hidden` until the recipe starts.
- **Be honest about limits.** A touch hold works only while the finger stays still, so say "press and hold", not "drag". Do not promise a response the device can't give.
- **Keep it quiet.** A hint is a caption, not a call to action. It sits near the object in `--color-ink-quiet` and can fade after the first use. See `references/copy.md` for tone.

## Conflicts and scoping

The object borrows input from the page. It must give back everything it does not use.

- **Native targets stay native.** A press that starts on a link, button, input, textarea, select, summary, label, or editable text gets no hold, no tap, and no menu override. The recipe's `ignore` selector does this.
- **Secondary click is overridden only inside the object's area,** only while the interaction is live, and never on a native target or while text is selected. Never on `body`, never site-wide, and never on other pages. Release the handler when the object unmounts.
- **Keyboard-opened menus stay native.** Handle `contextmenu` only when a mouse or pen right press started inside the area just before it. The Menu key and Shift+F10 then always open the browser's menu.
- **A drag also ends in a click.** On a large clickable area, remember where the press began. Ignore the click if the pointer moved more than about 10 px, if the press began on text, or if text is selected.
- **Touch long-press uses its own timer.** Android Chrome fires `contextmenu` on a touch long-press; iOS Safari does not reliably. Build the touch hold from pointer events and a timer, and ignore a `contextmenu` that follows a touch.
- **Selection and callout are off only during a hold.** Set `user-select: none` and `-webkit-touch-callout: none` on the object when the hold latches, and restore the previous inline values when it ends. They remove copy, save, and preview, so never set them on body text or links. iOS long-press behaviour varies by version: test on the target devices, and if the callout still appears over an image, draw the object on a canvas or set the style on the object for as long as the interaction is live.

## Robustness

- **Latch before holding.** A hold starts only after the press has stayed down for about 150 ms with a mouse and about 350 ms with touch. Quicker presses are clicks or taps and never start a hold. These are starting values; tune them on a real device.
- **Movement means scrolling.** If the pointer moves more than about 10 px before the latch, the visitor is scrolling or selecting. Drop the press, with no hold and no tap.
- **End every gesture everywhere.** Use `setPointerCapture` on `pointerdown`. End on `pointerup`, `pointercancel` and `lostpointercapture`. Also end on window `blur` and on `visibilitychange` to hidden: a switched-away window can swallow `pointerup`, and the hold stays latched with selection still turned off. On touch the browser first captures the pointer to the child that was hit, so moving capture to the object makes that child fire a bubbling `lostpointercapture`: only treat it as an end when its target is the object itself.
- **Let touch scroll.** Keep pointer listeners passive and never call `preventDefault` on touch input. Leave `touch-action` at its default or `pan-y`. The browser then owns a vertical drag, sends `pointercancel`, and the hold ends. `touch-action` must be set before the touch starts; you can't switch it on mid-gesture. Use `none` only on a small object that must follow the finger.
- **Clean up fully.** One function removes every listener, cancels the timer, ends any hold, and restores styles. Component frameworks call it on unmount; see `references/frameworks.md`.

## Strokes and sweeps

A stroke is a deliberate movement across an object: stroking a surface, wiping, scratching. Neither raw movement nor distance alone detects it.

- Net displacement since the pointer entered misses back-and-forth strokes. Raw accumulated distance fires on any jiggle.
- Track a sweep instead. A sweep accumulates movement while its direction holds. It ends on a direction reversal, a pause of about 140 ms, or the pointer leaving. Count it only if it travelled far enough: about 70 px, or a share of the object's width.
- Add a cooldown between counted strokes (about 200 ms), so speed can't spike the result.
- On touch, count only horizontal travel per move, with `touch-action: pan-y`, so vertical scrolling still works.
- The hit area follows the visible silhouette. Check with `document.elementFromPoint` at several points on the object, so a heading or overlay on top doesn't swallow the input.
- Give a button the same effect, for keyboard and switch users.

## Things the visitor makes

Some pages let visitors add something: place, draw, stamp, or build.

- **Land it under the pointer.** The part people look at goes where they clicked, not the object's origin or base.
- **Design the exit with the entrance.** If there is a limit, the oldest item leaves in a way that fits the concept. An item that vanishes reads as a bug. Keep some spare room for items that are still leaving.
- **Go past the limit when testing.** Add twice as many as allowed, quickly, and watch what leaves, the frame rate, and any counter.
- **Offer a button** that adds one in a sensible free spot, for keyboard users and for anyone who doesn't think to click the scene.

## Controls that change a form

Sliders, dials, and presets that rebuild a shape or an arrangement.

- **Look at every preset, both ends, and the way between.** Interpolating between two good states often passes through a mess. Rebuilding once, in an order that makes sense, can read better than a morph.
- **When a correct result looks broken, the visitor sees broken.** Some settings are meant to look empty, uneven, or wrong. Make that clear in the picture or with a short line beside it. An explanation in the code or the hand-over doesn't reach the visitor.

## Amplitude and feel

- **The focal detail answers, the body stays put.** When the object reacts to the pointer, let a small detail (an eye, a highlight, a single point) carry the response, and keep the large shape almost still. A whole shape turning toward the cursor reads as nervous. Amplitude starting values and how to measure them are in `references/motion.md` (Amplitude).
- **Use a slightly underdamped spring for "alive".** A small overshoot that settles quickly feels like a living thing; critical damping feels mechanical. Use `spring()` from `recipes/damp.js`. For plain followers that should glide, use `damp()`.

## Keyboard and screen readers

- **Decorative play needs no keyboard twin.** If the response only expresses character, keyboard users lose nothing. Mark the object `aria-hidden="true"` (a canvas with no content) and keep it out of the tab order.
- **It must not trap or block.** No focusable canvas without a job, no swallowed keys, no blocked scrolling, no focus stuck inside the object.
- **Meaningful actions get a visible control.** If a hold or secondary click changes content, state, or settings, add a real button that does the same (WCAG 2.1.1 Keyboard, 2.5.1 Pointer Gestures). No WCAG criterion names the context menu; treat it like any pointer-only path.

## Reduced motion

- **The interaction is off.** No hover response, no hold, no tap impulse. Show the object's static frame.
- **Native behaviour comes back.** The native context menu, text selection, and callout work everywhere, including on the object. If reduced motion turns on mid-hold, end the hold and restore styles at once. `recipes/press-gestures.js` does this through `onMotionPreferenceChange`.
- **Hints are hidden,** because they describe something that no longer happens.

## Performance

- **One loop.** Callbacks store targets; one animation loop (`createTicker` or the GSAP ticker) applies them. Never start a tween or a new rAF per pointer event.
- **No layout reads per frame.** Cache the object's rect and refresh it on press, on enter, and after scroll or resize. Write transforms or canvas pixels only.
- **Stop when idle.** When nothing is moving and no input is active, the loop stops. Pause it off-screen and when the tab is hidden (see `references/motion.md`).

## Interaction checks

- Is there at most one response per input, chosen with the owner?
- Does a quick click or tap never start a hold?
- Does a vertical swipe over the object still scroll the page on a phone?
- Do links, buttons, inputs and selected text inside the area keep their native menu?
- Does the menu stay native on every other page and outside the area?
- After alt-tab mid-hold, is the hold released and text selection back?
- With reduced motion on, is everything native and the hint gone?
- Is every meaningful action reachable by keyboard through a visible control?
- Does everything a visitor can add also leave well, past the limit?
- Does every setting of a control look intended?

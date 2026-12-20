# Loaders and First Impressions

The loader is the first beat of the story. It's the first thing the visitor experiences, and it sets expectations for everything after. Treat it as a designed moment, not a spinner.

## What the first seconds should do

- Tell the visitor where they are. Use the concept, motifs, and palette.
- Show real progress when it's known. A percentage or a stage name is more honest than an indefinite spinner.
- Hand off smoothly to the first scene. The loader should end where the site begins, not cut off abruptly.
- Stay short. If the page is ready, don't hold the visitor for the loader's full animation. Make the loader's length depend on what's actually loading, with a sensible minimum and maximum.

## Before the module loads

When styles or the loader arrive through a JS module (Vite dev injects CSS from JS), the browser can paint the raw page before the intro exists. Cover the first paint from `<head>`:

- An inline script adds a class such as `intro-active` to `<html>`. Inline critical CSS shows the intro while that class is set, and hides the rest of the page with `visibility: hidden`, so layout is still measured.
- The same script removes the class after a timeout (about 6 seconds), and sets `window.__introFallback` to tell the loader not to run later. A blocked or failed module must never trap the visitor, and a module that arrives after the timeout must not bring the cover back.
- Once the module has started the loader, it sets `window.__introStarted`. From then on the inline script's timer and skip handler do nothing, so a late timer cannot hide the intro while `runLoader()` is still running.
- Bind the skip control in the inline script too. The intro is visible from the first paint, so its skip must work from the first paint. When the inline script lifts the cover itself, it moves focus to `main` before it hides the intro.
- In the module, skip `runLoader()` when `window.__introFallback` is set. Otherwise set `window.__introStarted = true` right before `runLoader()`, and pass `onBeforeHide` to remove the class. The head snippet is in the header of `recipes/loader.js`.
- Without JS, nothing changes: no class, no cover.

## The live intro

Prefer an intro that runs as the first scene, not as a separate screen in front of it. The visitor sees the site begin while the rest loads.

- Wait only for the first real content: fonts ready (`document.fonts.ready`), the first image decoded (`img.decode()`), or the hero video at `readyState >= 2` (`loadeddata`). Don't wait for the whole site.
- Set a minimum duration of about 0.6 seconds, so the intro doesn't flicker when content is already cached. This is a starting point, and `recipes/loader.js` uses `minMs = 600` by default.
- Reduced motion has no minimum hold. The intro ends when its tasks finish, or at `maxMs`, whichever comes first, so no visitor waits through an animation they turned off.
- Set a maximum wait of about 3 seconds (`maxMs = 3000` in the recipe). It caps the wait for tasks. Once the tasks finish, or the cap passes, the minimum hold runs, and it is capped at `maxMs` too. An `onExit` animation can add at most 1.2 seconds after that.
- How often the intro plays comes from the brief. By default the recipe drops the minimum to zero on a return visit, tracked with `sessionStorage`. Pass `storageKey: null` to play it in full on every load. See Repeat visits below.

See `recipes/loader.js` for a working version with these waits.

## While the page is busy

Loading and compiling a heavy scene blocks the main thread, at the moment the intro should look its smoothest.

- Animate the intro with CSS `transform` and `opacity`, with every delay set up front. It then keeps moving while no script can run.
- When the length is unknown, let the steps arrive more and more slowly. Something should still be changing at the maximum wait. An intro that finishes early and then freezes looks broken.
- Draw the first scene once under the cover, so its shaders compile before the exit starts and not during it. With three.js, `await renderer.compileAsync(scene, camera)` compiles without stalling where the browser supports parallel compiling. Compile every material and lighting state the story will show, not only the first: the first frame of a later beat hitches too.
- If the intro itself draws to a canvas, it stops when the main thread blocks. Move its drawing to a worker with `canvas.transferControlToOffscreen()`, and keep a CSS version where that isn't supported. Keep the worker and its context alive until the exit has finished.
- Give the cover and the scene's entrance separate clocks. They start together when the scene is ready. If the maximum wait passes first, the cover lifts over readable text, and the scene makes its entrance when it arrives.
- If intro shapes become parts of the scene, place them with the same numbers the scene uses. Overlay a capture of each at several window shapes to check that they line up.

## No visible stand-in

- Do not show a static version of the signature object first and then swap in the live one. A logo image that is replaced by its animated version reads as a glitch, not an intro.
- Let the live version build itself from an empty or quiet state, so the first thing the visitor sees is already the real thing.
- Keep the static version for two cases only: no JavaScript (`<noscript>`), and a failed start (WebGL unavailable, the script throws). Show it in place of the live version, never before it.
- Under reduced motion, render the live version's final frame instead of the static stand-in, so the two paths look the same.

## Markup and state contract

- The intro element ships with the `hidden` attribute. A visitor without JavaScript never sees an intro that can't run.
- The recipes rely on `hidden`. `recipes/tokens.css` sets `[hidden] { display: none !important; }`, so an author `display` rule cannot reveal the intro. If the intro needs a layout `display`, put it on an inner wrapper, not on the element that carries `hidden`.
- `runLoader` removes `hidden` when it starts. When the intro is done, it awaits an optional `onExit(el)` for an exit animation, then sets `hidden` again and `data-loader-state="done"`. The page is revealed at that moment.
- "Done" means every task has settled, or `maxMs` has passed, or the skip control was pressed. `onExit` can add at most 1.2 seconds after that, and it is skipped under reduced motion and on skip.
- Skip ends the intro at once at any point: while the tasks load, during the minimum hold, and during `onExit`, which is cut short. The skip listener stays attached until the intro hides, so a press at any of those points takes effect.
- Focus: if focus is inside the intro when it hides, `runLoader` moves it to `target` before hiding the intro. The default target is `main`, or `document.body` when there is no `main`. If the target can't take focus, `runLoader` adds `tabindex="-1"` to it. The focus call uses `preventScroll`, so the page does not jump.
- Once "Ready" is written, the status is final. Late progress updates are ignored.
- Reduced motion has no minimum hold (see the bullet above). Completion still waits for the tasks, or for `maxMs`, whichever comes first.
- Put the status live region in the initial markup: `<p data-loader-status aria-live="polite"></p>`. Screen readers announce changes to regions that already exist. If the region lives elsewhere, pass it as `statusEl`. If neither is present, `runLoader` creates one before the first message and writes that message on the next frame.
- Option names, exactly: `el`, `tasks`, `minMs`, `maxMs`, `onProgress`, `onExit`, `statusEl`, `storageKey`, `target`, `onBeforeHide`. The skip control is found with `[data-loader-skip]`. The result reports `reduced`, `short`, `skipped`, `timedOut`, `errors`, and `elapsedMs`.
- Lift any page cover before moving focus. Focus can't land on an element that is under `visibility: hidden`, and the call fails silently. Pass `onBeforeHide(el)`, which runs once before the focus hand-off and the hide, on every path: done, timeout, skip, and error. Lift the cover there.

## Ways to build a loader

- **Counter:** a number that counts up in the site's type, with a short closing motion. Good for sites where progress is part of the story.
- **Motif reveal:** the loader draws one of the site's motifs, such as a line or shape, and completes it as the site appears.
- **Text sequence:** a short line that appears and resolves, using the concept's voice.
- **Scene assembly:** pieces of the first scene arrive and settle into place.

Pick one based on the concept. Don't combine them unless the combination says something.

## Counters and scrambled text

- Use `font-variant-numeric: tabular-nums` on counters, so digits don't shift width as they change.
- For a scramble effect, put the final text in `aria-label` on the element, and mark the animated characters `aria-hidden="true"`. Screen readers then announce the final text once, not each random character.

## Technical notes

- Load the loader's assets first, and keep them small. A loader that takes time to load defeats its purpose.
- Track real progress using the asset loading events of the framework or loader you use. If progress can't be measured, show a clear stage message instead of a fake percentage.
- Show the loader even on fast connections, but keep it short enough that it doesn't feel like a delay.
- If the loader fails, move on. Never hold the visitor on a loader that can't finish. Show the content with a clear message if something important failed.
- A wait that depends on frames (a first rendered frame, a scene's ready flag) counts only visible time. Hidden tabs run no `requestAnimationFrame`, so a wall-clock budget drops a working scene in a background tab. Reset the budget while `document.hidden` is true.
- Do not await a scene's intro before initializing the rest of the page. Start the intro, and let the page set up beside it.

## Repeat visits

- **Decide how often it plays from how often people come.** Visitors who return, or who come to do a task, get a shorter version or none. A site people see once, as an experience, can play it on every load, as long as it stays short and can be skipped. Ask the owner when the brief doesn't say.
- **Tell the owner which rule applies.** Owners test by refreshing. An intro that plays once per session looks broken to them.
- **A refresh starts at the top,** so the intro and first screen play. Set `history.scrollRestoration = "manual"` and scroll to the top unless the URL has a hash. Reset again after the loader, so a late restore or smooth scroll can't leave the page halfway down.
- **A hash can be left over.** On a one-page experience, the chapter links put a hash in the URL, and a later refresh then looks like a deep link and skips the intro. Tell the two apart by the navigation type: a link to a chapter opens there, and a refresh clears the hash and starts over. On reading pages, such as articles and docs, a refresh keeps its hash.
- **Don't leave restoration on `manual`.** It also stops Back from returning to the previous section. Firefox uses the value that was set before the refresh, so switch it as the page leaves:

```js
// In <head>, on a one-page experience with an intro
const reloaded = performance.getEntriesByType("navigation")[0]?.type === "reload";
if (reloaded && location.hash) history.replaceState(history.state, "", location.pathname + location.search);
if (!location.hash) history.scrollRestoration = "manual";
addEventListener("pagehide", () => { history.scrollRestoration = "manual"; });
addEventListener("pageshow", () => setTimeout(() => { history.scrollRestoration = "auto"; }, 500));
```

## Break it on purpose

A loader is the one element that can lock everyone out. Before delivery, try each of these and check that the page ends up complete: nothing covered, no heading missing, no half-finished scene.

- The main script blocked, and arriving just before and just after the failsafe timer.
- The scene's script slow, failing, and never arriving. WebGL off, and the context lost during the exit.
- Skipping at every stage, including before the main script has run.
- Scrolling a little while the scene is still loading. Entrance code often assumes the page is at the very top.
- The tab in the background, the phone rotated, and reduced motion switched on, each during the intro.
- A refresh at the top, halfway down, and after a chapter link. Back and forward.

## Accessibility

- The loader must announce its state to assistive technology. Use an `aria-live` region for stage messages, and set `aria-busy` on the region that's loading.
- Reduced-motion users get a static or minimal loader. Show the final frame and keep the progress information. Don't count or travel.
- Don't block keyboard access to the page while the loader plays, unless the content can't be used yet.
- Give the loader a skip control from the first frame (`data-loader-skip` in `recipes/loader.js`). It ends the intro at once at any point until the intro hides. See the skip and focus bullets in the contract section.

## Checks

- Does the loader show the concept in the first second?
- Does it end where the first scene begins?
- Does it wait only for first real content, within a minimum and a maximum?
- What happens on a slow connection and a failed load?
- Does it play as often as suits how often visitors come, and does the owner know the rule?
- Does it work with reduced motion and screen readers?
- Does the intro ship `hidden`, and does reduced motion skip the minimum hold?
- Is any static stand-in shown only without JavaScript or after a failure, never before the live version?

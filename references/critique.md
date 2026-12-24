# Screenshot Critique Loop

Judge the page by looking at it, not by reading the code. Visual problems hide in code, and code reviews miss what a visitor sees.

## The loop

1. Build a version that runs locally.
2. Capture screenshots. Run these from the project root, so Playwright resolves from the project:

   ```
   npm i -D playwright
   npx playwright install chromium        # add firefox webkit to check other engines
   node <skill-dir>/scripts/screenshot.mjs <url> [outDir=./screenshots] [--wait=4500] [--browser=chromium|firefox|webkit]
   ```

   `<skill-dir>` is this skill's folder. Or copy the script into the project and run the same command from there, with `./scripts/` in place of `<skill-dir>/scripts/`. Use `--browser=webkit` and `--browser=firefox` to check Safari-like and Firefox rendering. If you add a check of your own, wait for the state you need rather than for time: headless browsers can drop to a few frames per second, so fixed sleeps make timing checks flaky. Poll for a data attribute, a class, or a settled scroll position.
3. The script writes captures at 1440x900 and 390x844, reduced-motion captures, and scroll-position captures. The WebGL-off variant is Chromium-only. Errors go into `report.json`: `consoleErrors`, `consoleWarnings`, and `pageErrors` for each variant under `variants`, and a top-level `warnings` array.
   Each variant also reports `overflowX` (sideways overflow in px) and `fixedCover` (the share of the first screen covered by fixed or sticky elements other than the header). An `overflowX` warning is a fix. For a `fixedCover` warning, check the capture: a banner, bar, or dialog covering the first screen is a fix; a deliberate full-screen layer behind the content is not.
4. Open and look at every image. Do not skip the mobile captures or the WebGL-off captures. On pinned or smooth-scroll sites, the full-page captures can be stale: reveals may not have run, and pinned sections may repeat. Judge layout from the viewport captures.
5. Score the page against the rubric below.
6. Fix the top three problems. Keep each fix small and specific.
7. Repeat.

After fixing a round, send the screenshots, the URL and the list of fixes to an outside reviewer (see "Outside reviewer" below). Do not mark a round done on your own review alone.

Do at least two rounds. Stop when no category scores below 7 and the last round's fixes were small, such as timing, spacing, or copy. If the last round still needed large changes, run another round.

## Overlap check

`scripts/overlap.mjs` checks that copy does not sit on the subject of an image. Run it from the project root, with the same Playwright install as the screenshot step:

```
node <skill-dir>/scripts/overlap.mjs <url> [--sizes=1280x720,1366x768,1440x900,1920x1080,2000x815] [--wait=4500]
```

Each section with a subject image must carry this markup:

- `data-obj="x0,y0,x1,y1"` on the section: the subject's box, in percent of the image frame (left, top, right, bottom; 0 to 100).
- A `.frame` or `[data-frame]` element inside the section: the image frame.
- A `.copy` or `[data-copy]` element inside the section: the text block.

Sections without `data-obj` are not checked. The script prints how many sections it checked at each size. Exit codes:

- 0: every section was checked, and none overlaps.
- 1: at least one overlap. Skipped sections are listed too.
- 2: the check is incomplete. No `[data-obj]` sections were found, or one or more were skipped: the `.frame` or `.copy` element is missing, `data-obj` is not four numbers with 0 <= x0 < x1 <= 100 and 0 <= y0 < y1 <= 100, or the frame or copy is not rendered at that size. The skipped sections are printed.
- 3: setup error. Playwright is missing, the browser failed to launch, the arguments are bad, or the page failed to load. Anything found before the error is still printed.

Only exit 0 counts as a pass. If no section places copy over or beside a subject image, skip the check and write "overlap check: not applicable" in the critique log.

Limits. The check measures one still frame per section, 600 ms after it scrolls into view, so confirm with the screenshots:

- A frame that is scaled or rotated with CSS transforms maps the subject box only approximately.
- With `object-fit: cover`, the image is cropped differently at each size. Set `data-obj` in percent of the visible frame, and check it at the extreme sizes.
- A reveal that takes longer than 600 ms may be measured mid-animation.
- A pinned section is measured at one scroll position only.

## Outside reviewer

The reviewer is a fresh subagent that did not build the page. Give it only the screenshot paths, the URL, and the list of fixes from this round. Do not give it the brief, the code, or your own scores. Ask for a score per discipline (Design, Usability, Creativity, Content), the top eight problems ranked by impact, and what still looks generated.

If subagents are not available, ask the user to review the screenshots and the fix list instead. Never send screenshots or the site to an outside service without the user's permission.

## Assets are scored alone first

A page score averages, so strong type can carry a weak drawing past the bar. Before the first page round, every asset made in code has its own sheet and its own score, by the method in `references/asset-craft.md`. During page rounds, if the outside reviewer names a drawing or an object as the thing that looks generated, take that asset back to its own sheet. Don't fix it with crop, blur, scale or motion.

## Scale the check to the change

The full loop is for the build as a whole and for broad changes. A small change gets a small check: the capture that shows it, the test that covers it, and the build. Run the full screenshot set, all browsers, and a fresh review when a change touches layout, loading, input, or state logic, and before delivery. An owner waiting on a one-line fix should not wait for a full critique round.

An independent review needs a limit too. Name the two or three failures that would hurt visitors most, ask for those first, and ask for findings as soon as there are any. A long list of cases in every browser takes a long time, and the serious ones may come last.

## When a test result surprises you

- Run it again alone. Several browsers at once, or a browser without the graphics card, can be slow enough to fail a working page.
- Run the same test on the previous build. If it fails there too, the latest change didn't cause it.
- A screenshot can time out while a page loads or animates. Record frame times inside the page, or capture a screencast, before you call it a freeze.
- For motion, judge a contact sheet of frames at fixed steps, not one capture.

## Rubric

Weights follow the Awwwards structure: Design 40%, Usability 30%, Creativity 20%, Content 10%. Score each category from 1 to 10. These are self-assessments. This skill is not affiliated with or endorsed by Awwwards.

Weighted total = 0.4 x Design + 0.3 x Usability + 0.2 x Creativity + 0.1 x Content.

Approximate figures, which may have changed: the Awwwards Honorable Mention starts around 6.5, and the Developer Award goes to Site of the Day winners that score above about 7 on developer criteria. Check the current Awwwards rules before quoting them.

### What the scores mean

- **4:** Visible defects. Broken at 390px, unreadable text, or a missing fallback.
- **6:** Competent and clean. It could belong to many brands.
- **7:** Specific to this concept, with a few generic seams.
- **8:** Every screen is specific. Motion and type carry the concept, and a reviewer can't name a seam.
- **9:** A trained reviewer finds almost nothing to fix.

Rules for using the numbers:

- Score the baseline before you change anything. Without it, a rise has no meaning.
- A 7.5 is a 7. Round down.
- When your score and the outside reviewer's differ, keep the lower one.
- Once a bar can be checked by a script, make it a check, so it can't quietly slip back.

### Score caps

- At desktop widths (1280px and wider), any headline over two lines: Design max 7.
- Every screen shares one composition: Creativity max 7.
- A live readout (score, counter, progress) gives a wrong result in any mode: Usability max 6 until fixed.
- Body text under 16px after any scaling: Usability max 7.
- An asset on the page scored under the bar for its role on its own sheet, or was never scored: Design max 6.

### Design (40%)

- Is there one clear focal point on each screen?
- Does the type have a voice, with scale contrast that matches the concept?
- Does the spacing make a rhythm, with rest areas after intense moments?
- Is the palette disciplined: one ground, one accent, used sparingly?
- Does each section reuse a motif?
- Do the images and 3D look made for this site, not taken from a template?

### Usability (30%)

- Can a first-time visitor find the main action within five seconds?
- Does it work at 390px wide, with no horizontal scroll and readable text?
- Does it work with reduced motion on, and still tell the story?
- Does it work with WebGL off, with the same content?
- Does it work by keyboard alone, with a visible focus state on every control?
- Does scrolling behave natively, with keyboard paging and the scrollbar working?

### Creativity (20%)

- Is there something specific someone would describe to a friend? A moment counts. So does a system, such as "the whole site reads like a ship's log."
- Is it tied to the concept, and not added as an effect?
- Does it match the shape chosen in DESIGN.md section 6? On a system site that scores low here, strengthen the rule. Do not bolt on a moment.
- Would a stranger guess the template from one screen? If yes, run `references/anti-generic.md`.
- Does the site do one thing with confidence, rather than five things lightly?

### Content (10%)

- Is the copy specific? Could any company say it?
- Does the site still make sense with motion off?
- Is every placeholder marked, with no lorem ipsum and no invented proof?
- Do headings and labels say what the content is?

## Developer-quality pass

Run this after the design scores:

- **Semantics.** Landmarks, one `h1`, logical heading order, real links and real buttons.
- **Console and page errors.** In `report.json`, each variant under `variants` has `consoleErrors` (console errors), `consoleWarnings` (console warnings), and `pageErrors` (uncaught page exceptions). Resolve every entry in each. The top-level `warnings` array holds notices from the run, so read it too. The top-level `skipped` array lists variants that did not run, such as the WebGL-off capture on Firefox or WebKit, with the reason.
- **Performance.** Frame rate on a mid-range phone, first-load weight, and the pixel density cap.
- **Canvas rest and pixel ratio.** On a page with a WebGL scene, `frame-metrics.mjs` reports 0 draw calls at rest (or the loop is meant to move and pauses off-screen), and a canvas pixel ratio of 2 or less at 390x844@3. See "Measuring a 3D scene".
- **Work that runs off-screen.** Scroll a looping section, a marquee, or a canvas out of view, then count what still runs: `document.getAnimations().filter(a => a.playState === "running").length` covers CSS and Web Animations, pseudo-elements included. Off-screen work should be zero, or paused. For a multi-page site, visit several routes and come back: the count of canvases, media elements, and running animations should return to where it started. A rising count is a leak in some cleanup.
- **Accessibility.** Contrast, focus, alt text, reduced motion, and 200% text size.
- **Responsive.** 390px and 1440px both work, and nothing overflows.

## Quick tests

- **One-screenshot test.** Look at one screen. Can you tell what the site is about and which concept it belongs to?
- **Squint test.** Blur the image. Is there one clear shape or mass that holds the eye?
- **Three-second test.** Look at the first screen for three seconds, then look away. Can you say what the site offers and who it is for? If not, the first screen needs a clearer subject or headline.
- **Template test.** Is the layout a known template? Run the checks in `references/anti-generic.md`.
- **Mobile first-screen test.** At 390px, is the main action visible without scrolling?
- **Motif test.** Show one motif alone, with no caption. Can someone name it? If not, see `SKILL.md` step 3.

## Mobile checks

Look at every 390px capture for these. Each one is a fix, not a taste choice.

- **Page length.** A grid that drops to one column can make a page several times longer than the desktop one. Small items such as photos and thumbnails usually work in two columns.
- **Rows of controls.** Filters and tabs stay on one line, or scroll sideways inside their own row. They don't wrap into two ragged lines.
- **Dialogs and lightboxes.** Full screen on a phone, with the image as large as the screen allows, controls that don't box it in, and nothing from the page showing through, such as the header.
- **Captions and labels.** They wrap, and stay readable. Uppercase, wide-tracked labels that get cut to a few letters in a narrow column need the text face instead. See `references/typography.md`.
- **Heading size.** The largest heading fits on a few lines at 390px, with no single word broken across lines.
- **Fixed elements.** Banners and floating bars cover about 15% of the first screen at most (`fixedCover` in `report.json`).
- **Dead bands.** Look for tall empty stretches between the first screen's content blocks, usually left by a `min-height: 100svh` that the phone layout doesn't fill.
- **Sticky and fixed elements at every scroll stop.** Check them at every scroll stop, not only at the top. A sticky figure can cover the text it belongs to halfway down the page.

## Measure, don't guess

For motion amplitude and position, numbers beat impressions. "It moves too much" and "I can't see it move" can both be true of the same build, on different parts of it.

- Capture the element at rest and at its full response, for example with the pointer at the far edge of the object. Compare its position or angle across the two captures, and write down the difference in px or degrees.
- Measure the large shape and the small focal detail separately. A large shape usually wants far less travel than a small detail.
- Record the numbers in DESIGN.md next to the motion decision, so the next change is a step from a known value. Starting amplitudes and how to tune them are in `references/motion.md`.

## Measuring a 3D scene

Eyes judge a canvas scene well, but they miss draw calls at rest, a missing pixel ratio cap, and flat frames with fine averages. Run `scripts/frame-metrics.mjs` each round on any page with a WebGL canvas. Use the project root, with the same Playwright install as the screenshot step:

```
node <skill-dir>/scripts/frame-metrics.mjs <url> [--selector=canvas] [--sizes=1440x900,390x844] [--wait=4500] [--out=./screenshots/metrics] [--rest=1000] [--browser=chromium] [--regions=name:x0,y0,x1,y1;...] [--time=1] [--ablate] [--flicker]
```

It measures each size, and adds 390x844 at pixel ratio 3. It writes `metrics.json` and the screenshots it used. Exit codes: 0 measured with no warnings, 1 measured with warnings, 2 nothing to measure (no canvas matched, or no WebGL context), 3 setup error. The thresholds sit at the top of the script. They are starting points, so tune them for the brief.

How to read the numbers:

- **Rest draws.** Draw calls during `--rest` ms with no input. A scene that renders on demand shows 0. A warning means a loop keeps drawing: a render loop that never stops, a damping or idle animation that never settles, or an effect that marks itself dirty every frame. It is fine for a scene meant to move. Then check that the loop pauses off-screen and under reduced motion. Look at the render loop first.
- **Frames with draws.** Frames that drew at least once. Many draw calls in few frames is a heavy frame. Few calls in every frame is a light loop that never rests.
- **Pixel ratio.** Backing width over CSS width. Above 2 at the 390x844@3 size means the cap is missing or set on the wrong object. Fix it where the renderer is created and where it resizes.
- **Frame timing.** Median, 95th percentile, and long frames over 50 ms during a small scroll. Headless timing, often on software rendering, is indicative only. It is not a device test. Use it to compare two builds, and confirm speed on a real phone. A few long frames with a fine median are a note, not a warning: headless rendering stalls now and then. A warning means the median is slow too. It usually points to a shader compile, a texture upload, or a post pass that is too heavy. Look at the post-processing and the first-frame work.
- **Luminance percentiles.** p1, p5, p50, p95 and p99 in linear light, decoded from sRGB. A p50 near zero is a dark frame. A p99 near 1 is a bright one.
- **Tonal range in stops.** log2(p99 / p1). A very low value looks flat or muddy. A very high one may crush or clip. Compare it with a frame you like, since the right range depends on the concept. Look at the key light, the environment, and the tone mapping.
- **Clipped highlights.** Pixels with any channel at 254 or above. A warning means blown highlights: too much light, no tone mapping, or an emissive layer that is too strong. A saturated brand color can raise it too, so look at a crop.
- **Crushed shadows.** Pixels near black. High values mean no fill or bounce light, or a background that is too dark for the object.
- **Local contrast.** Median standard deviation in 8x8 blocks, over the blocks that aren't flat, with the share of flat blocks next to it. A low value means the detailed parts of the frame are soft: missing texture, normal detail, or shape-defining light. A high share of flat blocks is fine for a plain background. If the whole canvas box is one flat tone, the script warns: the canvas is hidden behind a page background, or it draws nothing.
- **Mean saturation.** A frame that looks gray when the palette is colorful usually has the wrong color space, an overexposed key light, or heavy grading.
- **Banding.** A heuristic share of pixels in long runs of identical values with a one-level step at each end. It rises on dark smooth gradients and soft glows. Add fine grain or dither before the output, and render the gradient at a higher precision.

The numbers describe the composed page, with DOM overlays and CSS on top of the canvas. They include a shade layer, an opacity change, and a gradient mask. `--regions` adds named boxes in percent of the canvas box, for example the area behind the headline.

### Look at one layer at a time

A frame hides which layer owns a problem. Judge the layers in order, and fix each problem in the layer that owns it:

1. Albedo only: unlit colors and textures. Wrong hues and muddy textures belong here.
2. Gray clay with the key light only: one matte gray material, one light. Form, shadow shape, and light direction belong here.
3. All lights, without post. Fill, rim, environment, and exposure belong here.
4. The final frame, with post. Bloom, grain, vignette, and grading belong here, and only here.

Never fix lighting with grading. A grade pushed to rescue a bad light moves every pixel, and it breaks as soon as the scene changes.

### Ablation

Turn each layer off once and compare. With the scene hook below, run `--ablate`. The script reports the share of pixels that changed and the metric deltas for each layer. A layer whose removal does not hurt the frame, or improves it, is wrong or not worth its cost. Remove it or fix it. A layer that changes almost nothing is flagged in the notes.

### When numbers and eyes disagree

- After every change made to raise a number, look at a 2x crop of the area. If the number rose and the crop looks worse, the metric is blind there. Keep what looks right.
- A metric can be gamed. Grain raises local contrast and hides banding. Extra light raises the median and clips the highlights. Judge the change, not the score.
- The scoring rules in "What the scores mean" apply here too: round down, and keep the lower of two scores.

### Freeze before you compare

Compare captures only when the conditions match: the same time, the same size, and the same pixel ratio. With `freeze(t)` from the hook, the script renders one fixed moment. The reduced-motion still can serve as the baseline when there is no hook. Write the freeze time, the size, and the ratio in the critique log, next to the numbers.

### Judge the composed page

A canvas that looks right alone can vanish on the page. Check the canvas under CSS opacity, a shade layer, a gradient over it, and the text on top. Measure the composed page, as the script does, and use `--regions` for the area under text. If the numbers are fine alone and poor on the page, fix the page layers, not the scene.

### The scene hook

The script works without it. It reads `window.__scene` when it exists, and every member is optional:

- `ready`: a promise that resolves when the scene is drawn. The script waits for it, with a timeout.
- `freeze(timeSeconds)`: stop time-based animation and render that time.
- `layers`: an array of layer names, such as `["environment", "key", "grain"]`.
- `setLayer(name, on)`: show or hide one layer and render.
- `nudge(dxPx, dyPx)`: shift the camera by a fraction of a pixel, relative to the current offset, and render. `--flicker` captures before and after a 0.5 px nudge and writes a difference image. Edges change by design. Speckle away from edges is shimmer or z-fighting. Look at depth precision, the near and far planes, and normal maps.

- `state()`: returns JSON of what is visible, such as the camera pose and the active chapter. It may be async. Only `scripts/scroll-signature.mjs` reads it: it compares the result across forward, backward, jump, and reload. It catches a mismatch that the pixels hide, such as a shape that rotated a quarter turn too far. With `recipes/camera-rail.js`, report what is drawn, not the target: `state: () => ({ chapter: rail.activeIndex, position: camera.position.toArray(), fov: camera.fov })`.

Ship the hook only in development, or behind a query flag such as `?debug`. It is a test tool, never a visible feature, and it must not change what a visitor sees.

## Owner review

Screenshots do not show how a page feels in the hand. When the work is for someone else, run owner review rounds on a running preview alongside this loop. See `references/feedback.md`.

## Logging

Record each round in DESIGN.md section 12. Example:

| Round | Scores (Design / Usability / Creativity / Content) | Top fixes | Done |
|---|---|---|---|
| 1 | 6 / 5 / 7 / 6 | Hero focal point cropped too tight; mobile nav tap targets too small; loader ran 4 s | 3 of 3 |

## Be honest

- Scores are self-assessments. Write the evidence next to each score: which screenshot, which element, and what is wrong.
- Describe what you see, not how the page should feel. "The headline is cut off at 390px" is evidence. "It feels off" is not.
- Do not raise a score to end the loop. If the evidence does not support the higher score, keep the lower one.

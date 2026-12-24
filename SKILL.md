---
name: award-craft
description: Use when designing or building a website that should feel award-level, distinctive, cinematic, or premium. Covers brand sites, portfolios, landing pages, interactive stories, hero sections, scroll animations, GSAP, Lenis, WebGL or Three.js scenes, custom SVG illustrations and 3D models made in code, page transitions, and any request to make a site feel immersive or high-end. A purpose-first process with distilled craft patterns and code recipes. Not a component library, and it does not copy existing sites.
metadata:
  version: "1.1.0"
---

# Award Craft

Build pages where every element has a reason, and the reasons add up to one experience. The output is a finished, working page in code, backed by a written design document. This skill teaches taste as well as discipline: how to choose one concept, carry it through every section, and know when to stop.

## Start here

1. **If a site already exists, audit it first.** Before the brief round, audit the current site with `references/existing-sites.md`: its interactions and motion, fonts and brand marks, real and placeholder content and where the real version lives, asset weights and crops, bugs, and consent elements. The findings become one open keep, replace, or remove question in the brief round, listing what you found. Do not offer only a few fixed options. Record the answers in DESIGN.md section 13.
2. **Get the brief in one round.** Ask one set of questions that covers the visitor, the action they should take, the feeling, the purpose, the content and assets available, and the constraints (deadline, budget, languages, accessibility needs). Do not ask in several rounds.

   If the site is about a real subject (a person, a pet, a place, a product), ask for photos or a description of how it actually looks: colors, markings, shape, and the details people would recognize. Do not take appearance from a name or a brand idea. A product named after a color may not be that color. The name's meaning can seed the concept. It is not a fact about the subject.

   Ask where the site will be hosted and on what domain. Social previews need the absolute production URL, and the host decides the build output.
3. **Put the quality question in the same round.** If the user names sites they like, add one question to that round: which qualities they like (mood, pace, boldness, density, type, motion feel). It is part of the single set in item 2, not a second round. Write the answers down as words for the brief. Do not study, reproduce, or imitate that site's layout, code, assets, or signature effect. The patterns in this skill are the reference.
4. **Do not ask for the stack yet.** It is chosen at step 8, after the concept, because 3D, transitions, and page count decide it.

## The process

Work through these steps in order. Do not skip ahead to visuals. Write the output of each step into `DESIGN.md`, starting from `templates/DESIGN.md`.

### 1. Purpose

Write one sentence: what the site is for and what should change for the visitor after they leave. Example form: "After this page, a visitor should believe the studio builds calm, precise software and want to book a call."

If the sentence needs "and" three times, it is three sites. Split it or pick one.

### 2. Concept

Write a concept statement of two to four sentences. It names a mood, a material or texture, and a point of view. It is not a feature list.

Then name the **concept object or system**: the one thing the whole site is built from. A brand idea becomes a physical object, a material, or a rule of behavior. Every later decision is tested against it. See `references/patterns.md`.

Test: could a designer build the whole site from the statement and the object alone? If not, it is too vague.

### 3. Motifs

Pick two or three motifs that carry the concept across the site. A motif is a repeated shape, color, texture, line style, sound, type of motion, or way of revealing content.

Write them in a motif ledger:

| Motif | Represents | Appears in | Source or context |
|---|---|---|---|
| Thin horizon line | Patience, distance | Hero, section dividers, loader, footer | A horizon seen from a fixed point |

Every section reuses at least one motif. A section that reuses none is a candidate for cutting or rethinking.

Test each motif alone, without a caption. If a visitor can't name it, give it its source or its context. Light needs the window it comes through. A blink needs a face. A symbol that only the designer can read is decoration.

### 4. Story beats and where the distinction lives

Map the visitor's journey as beats: first impression, first interaction, main reveal, proof, invitation, and exit. Each beat gets one job. Motion, 3D, and sound are assigned to beats, not sprinkled everywhere.

Every site needs something a visitor could describe to a friend. That doesn't have to be an effect. Decide where it lives, from the brief, and choose one shape:

- **Moment.** One set piece at one beat. Add a second only if the story clearly needs it, and never more than two. Fits visitors who come once or rarely to be shown something: launches, campaigns, brand stories, single-page portfolios.
- **System.** No set piece. The distinction is a rule applied everywhere: how the concept object behaves, a type or layout rule, one motion grammar, a detail that repeats. Fits visitors who come to do a task or come back often: content and multi-page sites, shops, menus, booking, docs, calm or restrained brands, tight budgets, and light refreshes of an existing site.
- **Sequence.** A chain of moments, one per chapter, all built from one mechanic. Fits interactive stories, explorable scenes, and case studies told in chapters. Rest areas between the moments are part of the design.

Choose from the brief, not from what would look best in a showreel. Ask: does the visitor come to be shown something, or to get something done? How often do they come back? A spectacle the visitor meets on every visit turns into an obstacle. How many pages, and how much budget? What boldness and pace did the owner ask for? When the signals conflict, prefer the system, and keep any moment out of the path of the main action. A system with one moment on top is allowed. Write up both. Write the shape and the reason in DESIGN.md section 6.

For a moment or a sequence, write each moment with:

- what it is, and why it fits the concept
- its cost in performance and build time
- its reduced-motion version
- its mobile version, which is a designed touch equivalent, not a removal

For a system, write:

- the rule, in one sentence a designer could apply to a new page
- where it shows: every section and page, with how it shows in each
- what a visitor would notice after a minute on the site
- its still version: what the rule looks like with motion off, if the rule involves motion

A system is not the absence of an idea. If the rule can't be stated in one sentence, or a screenshot of any section doesn't show it, it isn't a system yet. Go back to the concept object.

Costs and fallbacks for each technique are in `references/techniques.md`. Forms each shape can take are in `references/patterns.md`.

### 5. Elements, each with a reason

For every element on the page, write one line: what it is and why it exists. Cover each of these explicitly:

- **Hero**: what the first screen shows, and why it could only belong to this site. A hero that would fit any brand is not finished. First-screen options are in `references/patterns.md`.
- **Header and navigation**: what the visitor needs to find, and how it fits the concept. Menus and page changes: `references/transitions.md`.
- **Typography**: the typeface choice and scale, with a reason tied to the concept. See `references/typography.md`.
- **Color**: the palette and its roles, with a reason. See `references/color.md`.
- **Spacing**: gaps and empty areas, and what pace they set. See `references/spacing.md`.
- **Loader**: what the first seconds communicate. See `references/loaders.md`.
- **Motion**: each animation's job: direct attention, show a relationship, set pace, reward an action. See `references/motion.md`.
- **3D**: what it shows that flat layout can't, and what happens without it. See `references/3d.md`. How it looks: `references/3d-look.md`.
- **Illustration and visuals**: what each image says about the concept. See `references/illustration.md`.
- **Every asset you make in code** (a drawing, an object, a character): a form brief and a row in the asset ledger in DESIGN.md section 7. Write the brief before the first line of geometry. See `references/asset-craft.md`.
- **Copy and voice**: headlines, body, and microcopy. See `references/copy.md`.
- **Details**: focus style, selection color, cursor states, favicon, page title, 404 page, meta and Open Graph image, and the sound toggle if there is sound. See `references/patterns.md`.

If an element can't name its reason, remove it. Decoration without a reason makes a page feel busy, not rich.

For each interactive object, write what every input does (hover, click, press-and-hold, secondary click, tap, long-press, keyboard) in DESIGN.md section 14. See `references/interaction.md`.

Some decisions have more than one good answer: the display or wordmark typeface, the signature interaction or system rule, the hover style, how a grid enters. Do not settle these in words. Render two to four options side by side with `scripts/compare.mjs` and let the owner choose. On an existing site, the current option is always in the sheet. Never replace an owner's brand mark or wordmark typeface without that side-by-side. Log each choice in DESIGN.md section 15. See `references/feedback.md`.

### 6. Whole-site coherence and anti-generic pass

Before building, check the whole:

- Does someone who sees only one section still know what the site is about?
- Do the motifs appear in every section?
- Does the pace change on purpose, with rest areas between intense moments?
- Could you swap the hero for another section and still feel the same site? If yes, the hero isn't specific enough.
- Does any element contradict the concept? Cut it or change it.

Then run the template check in `references/anti-generic.md`. Record the results in DESIGN.md section 11. Finish with a one-paragraph summary of the whole site. If the summary can't explain how the parts connect, go back to step 3.

### 7. Write DESIGN.md and the tokens

Fill in `DESIGN.md` in the project from `templates/DESIGN.md`. Turn its tokens into CSS custom properties, starting from `recipes/tokens.css`. Adapt the values to the concept. Do not keep the starter values.

Before you show the concept or start the build, run `node <skill-dir>/scripts/check-design.mjs DESIGN.md --stage=concept`. It reports empty answers, a purpose with three "and"s, a missing concept object, the wrong number of motifs, and a shape that wasn't chosen. Fix every failure.

When the work is for someone else, show the user the concept, the motif ledger, and the chosen shape (moment, system, or sequence) with its details before the full build. Wait for their response before building.

### 8. Stack

Recommend one stack, say why, and confirm it with the user. Defaults:

- **Single-page experience**: plain Vite with vanilla JS or TypeScript, GSAP, and Lenis. Add three.js if the site has 3D.
- **Multi-page content site**: Astro, with `<ClientRouter />` for page transitions.
- **Existing framework**: use what the project already uses. With React, use React Three Fiber only if the project needs 3D.

When you confirm the stack, ask it as its own labelled question, not inside a longer one, so the owner can't miss it. If the folder, repo, or existing files name a framework, say so and ask whether it is a requirement. Confirm the hosting target from the brief: static hosts take the build output folder as is.

Record the choice, the reason, and the hosting target in DESIGN.md section 9.

### 9. Build

Build in this order: structure and content in real HTML, then layout and type, then color, then motion, then 3D, then loader and fine detail. Keep the page working and readable at every step. Motion and 3D are layers on top of content, not the content itself.

Use files in `recipes/` as starting points. Adapt their values from DESIGN.md. Never paste a recipe unchanged. Write each feature's fallback while you build it, not at the end. Record the fallbacks in DESIGN.md section 10. Inside a component framework or a client-side router, read `references/frameworks.md` before wiring recipes in.

**Make the assets on their own first.** Drawings, objects and characters decide how good the page looks, and they are where generated work fails most often. Follow `references/asset-craft.md`: a form brief, a silhouette chosen from three, then passes for form, structure, surface and light. After each pass, run `node <skill-dir>/scripts/asset-sheet.mjs <asset.svg | asset.js>` and look at every cell. An asset goes on the page when a fresh reviewer, who sees only the sheet, scores it 8 or more for a main asset, 7 or more for a supporting one. If it can't reach that, change the route or cut it. Take the subject, the construction and the style from this site's concept. No kind of asset is the default, and nothing carries over from an earlier project. Do not settle for stacked spheres, cones and ellipses, unless the written style is geometric on purpose.

**Owner review.** When the work is for someone else, give the owner a running preview after the first working build, and ask them to use it on their own phone. Sort what they say into fixes, which you just do, and taste choices, which get rendered options. Batch each round into one message. The method is in `references/feedback.md`. Screenshot scores do not replace hands-on use, and owner review does not replace the critique loop. Run both.

### 10. Critique loop

Run the page locally, then capture it. From the project root, run:

```
npm i -D playwright
npx playwright install chromium        # add firefox webkit to check other engines
node <skill-dir>/scripts/screenshot.mjs <url> [outDir=./screenshots] [--wait=4500] [--browser=chromium|firefox|webkit]
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution is blocked.

`<skill-dir>` is this skill's folder. Run from the project root so Playwright resolves from the project, or copy the script into the project. Look at every image. Score the page, fix the top three problems, and repeat. Do at least two rounds, and log each one in DESIGN.md section 12. The method and rubric are in `references/critique.md`. For a small change, run only the check that shows it, as described under Scale the check to the change in that file.

In each round, also run `node <skill-dir>/scripts/overlap.mjs <url>` to check copy against subject images. Every image-and-copy section must carry the markup the script reads: `data-obj`, a frame, and a copy block (see "Overlap check" in `references/critique.md`). Skip it when no section places copy on or beside a subject image. Then send the screenshots, the URL and the fix list to a fresh outside reviewer (`references/critique.md`, "Outside reviewer"). Before delivery, run the copy audit in `references/copy.md`.

For a page with a canvas scene, also run `node <skill-dir>/scripts/frame-metrics.mjs <url>` each round. Fix each warning, or write in DESIGN.md why it stays, such as a scene that is meant to move. The method is in `references/critique.md`, "Measuring a 3D scene".

### 11. Verify

Work through `references/checklist.md` before calling the page done. Test in a real browser at desktop and phone sizes, with reduced motion turned on and WebGL turned off. For a site with more than one page, run `node <skill-dir>/scripts/route-check.mjs <baseUrl> <path1> <path2> [...]`: each new page should open at the top, back should restore the old position, and no route should scroll sideways at 390px. For a page with a scroll story or a scroll-driven scene, run `node <skill-dir>/scripts/scroll-signature.mjs <url>`: the same depth must look the same whether reached forward, backward, by a jump, or after a reload.

## What to deliver

When the build is done, hand over:

- The working site in code, runnable locally with the install and run steps written down.
- A filled-in `DESIGN.md` in the project, including the critique log.
- The screenshot set from the last critique round, or the paths where it is saved.
- Every line of copy you wrote that the owner has not confirmed, marked `[DRAFT: confirm voice]`.
- A short list of the choices you made that the user did not specify, such as the stack, the choice of moment, system, or sequence, or a placeholder, so they can redirect you.
- Any checklist failure that remains, with the reason it stayed.

## Non-negotiable rules

These apply to every site built with this skill, unless the user explicitly overrides one after hearing the tradeoff.

- **Reduced motion.** Every sequence has a reduced-motion version that keeps the meaning and removes travel, spin, parallax, and loops. Read `prefers-reduced-motion`, and also offer a visitor-facing setting that can override it.
- **Keyboard and screen readers.** Every control works with the keyboard and has a visible focus state. Important text stays as real text in the page, even when 3D draws the visuals around it. No text lives only inside a canvas. No interaction works only with a cursor or only on hover. Every hover has a tap or keyboard equivalent.
- **Native scroll.** Native scrolling, keyboard scrolling, and the scrollbar keep working. Smooth scroll may change the feel, but it never blocks these. No scroll hijacking.
- **Usable from any entry point.** The page works when opened at a deep link, refreshed mid-page, opened in a background tab, and with the 3D scene off-screen. A loader may cover the page while first content loads, within its maximum wait. Setup never waits on an intro, a scene, or an animation. Animations may wait on the page; the page never waits on an animation.
- **Native behaviour outside the object.** The context menu, text selection, and touch scrolling are overridden only inside a clearly scoped interactive area, and only while its interaction is live. Links, buttons, inputs, and selected text inside it keep their native behaviour. Anything suppressed during a gesture is restored when the gesture ends, is cancelled, or the window loses focus. Every meaningful secondary-click or long-press action has a visible alternative. A touch long-press uses its own timer, not the `contextmenu` event. See `references/interaction.md`.
- **Non-WebGL fallback.** If a 3D scene can't run, the same content and story still reach the visitor, through images, video, or simpler motion. Show a clear message, not a blank screen.
- **No flashing.** No content flashes more than three times per second (WCAG 2.3.1).
- **Auto-moving content.** Any auto-moving content that lasts more than 5 seconds has a pause, stop, or hide control (WCAG 2.2.2).
- **Scroll never moves the picture sideways.** Scroll position never drives a clip edge, wipe, cut line or mask edge sideways across an image. Moving whole panels in a pinned horizontal section is allowed. See `references/motion.md`.
- **Performance.** Keep the first load small. Defer heavy scenes. Pause off-screen animation and rendering. Cap pixel density. Compress models and textures. Check image and video weights before building, and never serve full-size originals. Target 60fps on a mid-range phone.
- **Contrast, size, and targets.** Body text meets WCAG AA contrast: 4.5:1 for normal text, 3:1 for large text. Body text is 16px or larger. Small labels and captions may be smaller when contrast is met and the reason is written down. Targets are at least 24 by 24 CSS px (WCAG 2.5.8). Aim for 44 by 44 (WCAG 2.5.5).
- **Focus.** Focus is not hidden behind sticky headers or overlays (WCAG 2.4.11). Aim for the enhanced focus appearance (WCAG 2.4.13, AAA).
- **Original work.** Write the code and make the assets. Licensed fonts and third-party 3D models need a license the user holds. Do not copy another site's markup, styles, scripts, or images.

## When to load the references

- Process and design document: `templates/DESIGN.md`, and `examples/worked-brief.md` for a filled-in example. Check a filled DESIGN.md with `node <skill-dir>/scripts/check-design.mjs DESIGN.md [--stage=concept|build|done]`
- Concept, concept object, and patterns: `references/patterns.md`
- Choosing techniques, costs, and fallbacks: `references/techniques.md`
- Generic defaults to avoid, and how to judge them as clusters: `references/anti-generic.md`
- Copy, voice, and microcopy: `references/copy.md`
- Page transitions and full-screen menus: `references/transitions.md`
- Screenshot critique, rubric, and logging: `references/critique.md`
- Typography and font loading: `references/typography.md`
- Palette and contrast: `references/color.md`
- Gaps, rhythm, and empty space: `references/spacing.md`
- Animation, scroll, and smooth scrolling: `references/motion.md`
- 3D scenes, WebGL, and interactive models: `references/3d.md`
- 3D look: light, color pipeline, materials, lens, and post-processing: `references/3d-look.md`
- Custom visuals and SVG illustration: `references/illustration.md`
- Making any asset in code (form brief, route, passes, scoring): `references/asset-craft.md`. Read it before drawing or modeling anything.
- 3D objects of any kind without a model file (assembled, turned, folded, soft, repeated, rule-built), and their materials and light: `references/modeling.md`, with `recipes/surface.js`, `recipes/studio.js` and `recipes/forms.js`
- SVG drawings that look drawn: `references/svg-drawing.md`, with `recipes/svg-kit.js` and `recipes/form-to-svg.js`
- Loaders and first impressions: `references/loaders.md`
- Two-mode sites (A/B, CV and story, day and night): `references/patterns.md` (Mode switches)
- Image states that must align: `references/illustration.md` (Aligned image sets)
- Copy and subject collision check: `node <skill-dir>/scripts/overlap.mjs <url>` (markup in `references/critique.md`, "Overlap check")
- Final check before delivery: `references/checklist.md`
- Redesigning a site that already exists: `references/existing-sites.md`
- Hover, click, press-and-hold, secondary click, tap, and long-press on interactive objects, things visitors add, and controls that change a form: `references/interaction.md`
- React, Next.js, Vue, Svelte, Astro, client-side routing, static export, and dev servers: `references/frameworks.md`
- Owner review rounds, option sheets, and logging decisions: `references/feedback.md`
- Starter code: `recipes/README.md` lists the recipes. Each recipe is a starting point, not a drop-in file. Input handling for an interactive object: `recipes/press-gestures.js`. Scroll lock for menus and dialogs: `recipes/scroll-lock.js`. A camera that travels through a 3D scene on scroll: `recipes/camera-rail.js`.
- Screenshot capture for critique: `node <skill-dir>/scripts/screenshot.mjs <url> [outDir=./screenshots] [--wait=4500] [--browser=chromium|firefox|webkit]` (setup in `references/critique.md`)
- Option sheets for taste choices: `node <skill-dir>/scripts/compare.mjs --init <dir>` writes a starter sheet, and `node <skill-dir>/scripts/compare.mjs <sheet.html> [out.png]` renders it (see `references/feedback.md`)
- One asset alone, in every condition that exposes it: `node <skill-dir>/scripts/asset-sheet.mjs <asset.svg | asset.js> [more.svg ...] [--zoom=name:x,y,w,h]` (method in `references/asset-craft.md`)
- Draw calls at rest, pixel ratio, frame timing and image statistics of a canvas scene: `node <skill-dir>/scripts/frame-metrics.mjs <url> [--ablate] [--flicker]` (method and the `window.__scene` hook in `references/critique.md`, "Measuring a 3D scene")
- Same visible state at a scroll depth, forward, backward, by a jump, and after a reload: `node <skill-dir>/scripts/scroll-signature.mjs <url> [--depths=0.15,0.4,0.65,0.9] [--reduced]` (rule in `references/motion.md`, "Scroll stories")
- Scroll and overflow checks across routes: `node <skill-dir>/scripts/route-check.mjs <baseUrl> <path1> <path2> [...]`

## Definition of done

- `DESIGN.md` exists in the project and is filled in, with every section that applies and the critique log. `node <skill-dir>/scripts/check-design.mjs DESIGN.md` passes. Section 13 applies only to existing sites, section 14 only to pages with interactive objects, and section 15 only to work for someone else.
- The chosen shape is built. Each moment has its reduced-motion version, its touch version, and its fallbacks. A system rule shows in every section, including with motion off.
- The anti-generic check has passed, and its results are recorded in DESIGN.md.
- At least two critique rounds are logged for the build as a whole. Small later changes use the scaled check in `references/critique.md`.
- Every asset made in code has a row in the asset ledger, with a second score, from a fresh reviewer or the owner, that meets its bar: 8 for a main asset, 7 for a supporting one. Any asset without one is listed in the hand-over.
- `references/checklist.md` passes, with each failure explained.
- The page works with motion off, with WebGL off, by keyboard alone, and at 390px wide.
- When the work is for someone else, the user has seen the concept, the motif ledger, and the chosen shape before the full build.
- When the work is for someone else, at least one owner review round on a running preview is done, with its decisions logged in DESIGN.md section 15.
- On an existing site, every item in DESIGN.md section 13 has the owner's answer, or stays as it was.
- On a site with more than one page, `scripts/route-check.mjs` passes, or each failure is explained.

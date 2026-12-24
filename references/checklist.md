# Final Checklist

Use this before calling a site done. Mark each item as passed, failed with a reason, or not applicable with a reason.

## Purpose and concept

- [ ] The purpose sentence is written, and the site's content matches it.
- [ ] The concept statement is written, and every section traces back to it.
- [ ] Someone who sees only one section can still tell what the site is about.
- [ ] `DESIGN.md` is written, using `templates/DESIGN.md`, and matches the built site.
- [ ] The shape in DESIGN.md section 6 (moment, system, or sequence) is built. Each moment has its reduced-motion and mobile versions. A system rule shows in every section and page, including with motion off.
- [ ] The shape fits the brief. No moment sits in the path of a task the visitor repeats.

## Existing site and owner review

- [ ] On an existing site, the audit in `references/existing-sites.md` is done, and every item in DESIGN.md section 13 has the owner's keep, replace, or remove answer, or stays as it was.
- [ ] Brand marks and the wordmark typeface are unchanged, or the owner chose the change from a rendered side-by-side.
- [ ] Anything the owner liked that was removed has a replacement in the same role.
- [ ] When the work is for someone else, the owner has used a running preview on their own phone, and the decisions are logged in DESIGN.md section 15.

## Motifs and coherence

- [ ] The motif ledger lists two or three motifs, with where each appears.
- [ ] Every section reuses at least one motif.
- [ ] The pace changes with the story, with rest areas between intense moments.
- [ ] Nothing contradicts the concept.
- [ ] Each element has a written reason. Elements without a reason were removed.
- [ ] The anti-generic pass in `references/anti-generic.md` is done. Each failed item was fixed or explained.
- [ ] Each motif can be named without a caption.

## Copy

- [ ] All copy is real and written for this site. No lorem ipsum, no placeholder claims. See `references/copy.md`.
- [ ] Headings and labels fit the voice in `DESIGN.md`.
- [ ] Every factual claim (places, counts, "all of these are…") matches the content it describes.
- [ ] Claims about the world have a source, or are listed in the hand-over as unchecked.
- [ ] Invitations welcome everyone. They don't list who is welcome.
- [ ] Copy you wrote is confirmed by the owner, or still marked `[DRAFT: confirm voice]` and listed in the hand-over.
- [ ] The copy audit in `references/copy.md` ran, and every high-severity finding is fixed.
- [ ] Every claim the page makes about itself (storage, privacy, counting) matches the code.

## Critique

- [ ] At least two critique rounds are logged, using `references/critique.md`.
- [ ] Screenshots were taken with `node <skill-dir>/scripts/screenshot.mjs <url> [--browser=webkit|firefox]`, run from the project root, at desktop and phone sizes, and the fixes from each round are recorded.

## Typography and color

- [ ] Two type families, plus at most one monospace family for labels. Licenses cover the use.
- [ ] Body text is 16px or larger. Smaller labels are documented with the reason, and they meet contrast.
- [ ] Body text meets 4.5:1 contrast. Large text meets 3:1. UI borders, icons, and focus indicators meet 3:1.
- [ ] Focus states are visible on every background.
- [ ] Font loading doesn't cause a visible layout jump.
- [ ] Palette, type, spacing, and motion values live as tokens in `recipes/tokens.css` or an equivalent single source.
- [ ] The accent keeps its one meaning. Active navigation, selected filters, and the current section use a different treatment, such as an underline, weight, or ink level. See `references/color.md`.
- [ ] Masked text reveals don't clip descenders, ascenders, or italic overhangs, during the reveal or after it. See `references/typography.md`.
- [ ] `scripts/overlap.mjs` reports 0 overlaps, with every image-and-copy section checked, at 1280x720, 1366x768, 1440x900, 1920x1080 and one ultrawide short size (about 2000x815). See "Overlap check" in `references/critique.md`. Not applicable when no section places copy on or beside a subject image.
- [ ] Body text is 16px or larger at every tested size after any scaling.
- [ ] A fixed header stays readable on every section's ground color, and never covers a headline.

## Motion and scroll

- [ ] Every animation has a stated job and uses a named easing token.
- [ ] Animations use `transform` and `opacity` where possible.
- [ ] Off-screen and hidden-tab loops are paused. `marquee.js` and `dom-gl-sync.js` pause their off-screen content with an `IntersectionObserver`, and `createTicker` pauses in hidden tabs. A loop added without these needs its own `IntersectionObserver` or visibility check.
- [ ] Smooth scrolling, if used, leaves keyboard and native scrolling working. Nested scroll areas use `data-lenis-prevent`.
- [ ] Looping or auto-moving content that lasts more than 5 seconds has a pause, stop, or hide control (WCAG 2.2.2).
- [ ] The reduced-motion version keeps the meaning and removes travel, spin, parallax, and loops.
- [ ] No content flashes more than three times per second.
- [ ] Scroll-driven CSS is wrapped in `@supports`, and content is visible without it.
- [ ] Every element hidden as a start state for a JS reveal has a failsafe, such as a CSS animation that shows it after a delay, so the content appears if the script never runs. See `references/motion.md`.
- [ ] No CSS transition runs on a property that a JS tween also drives on the same element.
- [ ] Locking scroll for a menu or dialog doesn't shift the layout behind it (`scrollbar-gutter: stable`, `recipes/scroll-lock.js`).
- [ ] Every held state (asleep, pressed, selected, finished) looks right as a still.
- [ ] No clip edge, wipe, cut line or mask edge moves sideways across an image during vertical scroll. Whole panels in a pinned horizontal section may move.
- [ ] In a scroll story, the state signature matches going forward, going backward, by a jump, and after a reload at the same depth (`scripts/scroll-signature.mjs`). See `references/motion.md`, "Scroll stories".
- [ ] Exact scroll progress drives navigation and ARIA. Smoothed progress drives only visuals, and only one smoother runs.
- [ ] Chapters hidden while inactive are `inert` and `visibility: hidden`, not only `opacity: 0`.
- [ ] Scene animations that close or cover something (a door, a lid, a clapper) reverse on scroll back and replay on re-entry. Simple reveals still play once.

## Modes

- [ ] Each mode control switches the whole page in one click, both ways.
- [ ] The mode survives in the URL, and opening that URL shows no frames of the other mode.
- [ ] Scores and counters count by the chosen mode.

## Transitions and navigation

- [ ] Route or view transitions move focus to the new page heading and update the document title.
- [ ] Cross-document view transitions have a fallback, because they are not supported in Firefox.
- [ ] Header and navigation work by keyboard, with visible focus and no hover-only menus.
- [ ] Focus is not hidden behind a sticky header or banner (WCAG 2.4.11).
- [ ] On a site with more than one page, following a link opens the new page at the top: `node <skill-dir>/scripts/route-check.mjs <baseUrl> <path1> <path2> [...]` fails otherwise. Back restores the previous position: check route-check's back warnings. See `references/frameworks.md`.
- [ ] Existing URLs still work, or redirect.
- [ ] The page sets up fully from a deep link, a mid-page refresh, a background tab, and with the 3D scene off-screen or lost.
- [ ] A refresh opens at the top unless the URL has a hash. On a one-page experience with an intro, a refresh also clears a hash left by a chapter link, and Back still returns to the previous section. See `references/loaders.md`.

## 3D and visuals

- [ ] Each 3D scene has a stated reason in the story. If the beat works flat, the scene was reconsidered.
- [ ] The page works with WebGL turned off, with the same content and story beats.
- [ ] WebGL2 is checked before a scene starts. No WebGL1 fallback is planned.
- [ ] Frame rate is acceptable on a mid-range phone, with the budget written down.
- [ ] `scripts/frame-metrics.mjs` shows 0 draw calls at rest (or a loop that is meant to move and pauses off-screen) and a canvas pixel ratio of 2 or less, including at 390x844@3. See "Measuring a 3D scene" in `references/critique.md`.
- [ ] Pixel density is capped at 2. Off-screen WebGL images are not drawn (`dom-gl-sync.js`), and any other canvas pauses itself when it is off-screen.
- [ ] One renderer per page. Geometries, materials, and textures are disposed when removed.
- [ ] Models and textures are compressed (Draco or Meshopt, KTX2).
- [ ] Every drawing, object and character made in code has a row in the asset ledger (DESIGN.md section 7) with a form brief, a role, and a second score from a fresh reviewer or the owner: 8 or more for a main asset, 7 or more for a supporting one. Assets with no second score are listed in the hand-over. See `references/asset-craft.md`.
- [ ] The generator script of each asset is in the project, with its seed. Heavy forms are built at build time or in a worker.
- [ ] Illustrations use the palette roles and motif rules. Photos share crop, grade, grain, and lighting.
- [ ] Text is real DOM text, not only drawn in WebGL.
- [ ] Every cursor-only or hover-only interaction has a touch and keyboard equivalent.
- [ ] No static image stands in for a live element and is then visibly replaced by it. A static version shows only without JS or when the live one fails. See `references/loaders.md`.
- [ ] The same image crops the same way on every page.
- [ ] Attached parts of a 3D object meet, close up and in motion.
- [ ] The object stays clear of the text in short wide and tall narrow windows, and the scene makes no draw calls while nothing changes.
- [ ] The visual contract in DESIGN.md is confirmed from screenshots with post-processing off. See `references/3d-look.md`.
- [ ] The tone curve is set on `renderer.toneMapping` and applied once: by the renderer, or by the final `OutputPass` when there is a composer. No second curve in a pass or shader.
- [ ] Brand colors on 3D surfaces match the DOM tokens in a screenshot.
- [ ] The scene rests: it makes no draw calls after the camera settles.
- [ ] Shaders are compiled before the scene is revealed, so the first frame doesn't hitch.

## Interaction

See `references/interaction.md` and DESIGN.md section 14.

- [ ] The native context menu, text selection, and touch scrolling are overridden only inside the interactive object's area, and only while its interaction is live. Links, buttons, inputs, and the rest of the page keep native behaviour.
- [ ] A press-and-hold ends, and text selection is restored, on release, `pointercancel`, lost pointer capture, window `blur`, and when the tab is hidden.
- [ ] A touch long-press uses its own timer, is cancelled when the finger moves, and leaves vertical scrolling working. It does not rely on the `contextmenu` event.
- [ ] Every meaningful secondary-click or long-press action has a visible alternative. Decorative play needs none.
- [ ] Hints match the input in use (pointer or touch) and say only what actually works. They are hidden when the interaction is off.
- [ ] Pointer-driven amplitudes were measured from captures and written down. See `references/motion.md`.
- [ ] State indicators don't change the size of their control.
- [ ] Anything a visitor can add has an exit as well as an entrance, tested past its limit.
- [ ] Every preset and both ends of a control look intended.

## Loader

- [ ] The loader shows the concept in the first second and hands off to the first scene.
- [ ] It waits only for first real content, within a minimum and a maximum duration. Reduced motion has no minimum hold.
- [ ] The intro element ships `hidden`. `runLoader` reveals it and hides it again at the end. The status live region is in the initial markup.
- [ ] It shows real progress where possible.
- [ ] A failed or slow load doesn't trap the visitor.
- [ ] It plays as often as suits the brief: shorter or none for people who return, every load only for a one-time experience. The owner knows the rule.
- [ ] The cases under Break it on purpose in `references/loaders.md` were tried.
- [ ] The loader announces its state to screen readers.
- [ ] The first paint is the intro or the first screen, never raw HTML, including on the dev server.

## Accessibility

- [ ] Every control works with the keyboard and has a visible focus state.
- [ ] Important text is real text in the page, not only inside a canvas.
- [ ] Meaningful images have `alt` text. Decorative images have empty `alt`.
- [ ] Reduced motion is respected from the system setting, and a visitor-facing setting is offered.
- [ ] The page still works at 200% text size without breaking the layout.
- [ ] Touch targets are at least 24px square, with 44px as the aim where the layout allows.

## Mobile

Check at 390px, in captures and on a real phone. See the mobile checks in `references/critique.md`.

- [ ] Grids of small items don't collapse to one very long column.
- [ ] Filter and tab rows stay on one line, or scroll sideways in their own row.
- [ ] Dialogs and lightboxes fill the screen, with nothing from the page showing through.
- [ ] Captions and labels wrap and stay readable. No label is cut to a fragment.
- [ ] Headings fit at 390px without breaking a word.
- [ ] Fixed banners and bars cover about 15% of the first screen at most (`fixedCover` in `report.json`), and no route scrolls sideways (`overflowX`).

## Performance and delivery

- [ ] The first screen loads quickly, with heavy scenes deferred.
- [ ] Image and video weights were checked. No full-size original is served. Thumbnails use `srcset`, so high-density screens get sharp files.
- [ ] Models and textures are compressed.
- [ ] Images use `<picture>` with AVIF or WebP and a fallback. The hero image has `fetchpriority="high"`. Images below the fold use `loading="lazy"`. Images have width and height.
- [ ] Fonts are WOFF2, preloaded for the first screen, and subset where the license allows.
- [ ] The page has been tested at desktop and phone sizes in Chromium, Safari (WebKit), and Firefox. Features with uneven support (cross-document view transitions, `text-wrap: pretty`) were checked in each. Run these from the project root, after `npx playwright install webkit firefox`, with `<url>` set to the running local build and `<skill-dir>` set to the skill root:
  - Chromium (default, no flag): `node <skill-dir>/scripts/screenshot.mjs <url>`
  - Safari (WebKit): `node <skill-dir>/scripts/screenshot.mjs <url> --browser=webkit`
  - Firefox: `node <skill-dir>/scripts/screenshot.mjs <url> --browser=firefox`
  - The WebGL-off variant is Chromium-only. It is skipped when `--browser` is `firefox` or `webkit`, so capture it in a Chromium run: `node <skill-dir>/scripts/screenshot.mjs <url>`.
- [ ] Console errors are checked and resolved.

## Metadata and details

- [ ] Page title, favicon, meta description, and an Open Graph image are set.
- [ ] A 404 page exists and follows the concept.
- [ ] The 3D object and its fallback, OG image, favicon, and 404 art show the same subject.
- [ ] Absolute URLs for `og:image`, `og:url`, and the canonical link point at the production domain.
- [ ] No old name, placeholder address, or "before deploying" note is left in the project. `.gitignore` covers secrets and the host's local files.
- [ ] The text selection color comes from the palette.
- [ ] Every third-party script that needs consent or notice (ads, analytics, embeds) still has it. A consent banner was not removed while its scripts load, and its accept and reject choices have equal weight. See `references/existing-sites.md`.

## Originality and licensing

- [ ] All code and assets are original, or licensed to the site owner.
- [ ] The build used the concept and this skill's patterns. No reference site was used as a source for code, layout, or assets.
- [ ] No markup, styles, scripts, or images were copied from another site.
- [ ] Fonts and models have licenses that cover the site's use.
- [ ] The originality check below ran, and its result is in DESIGN.md section 11.

## Originality check

Run it before delivery, and whenever reference sites, a template, a starter, or generated code fed the build. For a redesign that began from someone else's code, also see `references/existing-sites.md`.

Evidence, strongest first. Only the first few are proof. Style alone is not.

1. Identical files or assets: a hash match.
2. Identical text runs: eight or more words in a row, outside common phrases.
3. The same brand names, numbers, or unusual values.
4. Cropped or recolored copies of images.
5. Several distinctive elements from one source in combination.
6. General style.

Method:

- Hash the project's assets and compare them with the source, where you have it. Search the copy for long word runs.
- Look in git history too. An asset copied and later renamed or deleted still counts.
- Not red flags on their own: common layouts, a black background, big type, fade-ins, a standard library's default API usage.
- Recoloring or renaming a copied asset is never a fix. Replace it with original work.
- Missing evidence is not a pass. If you couldn't check something, such as a reference you can't access, say so in the report.
- Record the result as the "Originality check" row in DESIGN.md section 11.

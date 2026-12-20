# Award-Level Patterns

## How this was made

These patterns were distilled from studying award-winning sites and studio case studies from 2023 to 2026. They are vocabulary for making choices, not templates to fill in. Never reproduce a specific site's layout, code, assets, or signature effect. When a user names a site they like, follow the process in `SKILL.md`: ask which qualities they like, and write those qualities as words for the brief.

## Concept object

Strong sites turn one brand idea into a single physical object or system, then build the whole site from it. The idea becomes a thing the visitor can see and feel:

- A brand mark becomes a 3D landscape the visitor moves through.
- A brand idea of "magnetic" becomes an object pulled toward the cursor.
- A cold brand becomes a unique block of ice for each project.

Each project or item gets its own variation of the object, not one repeated asset. Every later decision is tested against the object: does this belong to it?

On a multi-page site the object can persist across pages. It forms the mark on the home page and becomes a quiet ambient field on the others, so the visitor never loses it. Use one canvas or scene for every route, not one per page. See `references/frameworks.md` for keeping it mounted across a client-side router.

On a site that already exists, the object grows from what is there: the current mark, fonts, and interactions the owner wants to keep. Start with `references/existing-sites.md`.

- **Fits when:** the brand has a strong idea that can become a thing.
- **Doesn't fit:** the content is a dense reference or catalog where the visitor needs speed above all.

## First screen

The hero does one strong thing and almost nothing else. Options:

- One 3D or textured object, centered or cropped large.
- Full-bleed media with a shader or treatment on top.
- Oversized display type that works as the picture.
- A live-rendered intro that flows into the first scene.

Test: remove any element on the first screen. If nothing is lost, remove it for good. The first screen must still work as real text with motion off.

## Typography

- Oversized display type with tight negative tracking at large sizes, around -0.02em to -0.05em.
- Small uppercase or monospace labels with positive tracking, around +0.04em to +0.1em. Use them only where the concept calls for labels (a catalog, an index, instruments, a log) and the label carries real information. Never put one above every heading as a default. See the eyebrow row in `references/anti-generic.md`.
- Extreme scale contrast between display and text. A headline many times the size of body text is a feature, not an error.
- Pairings: a serif with a grotesk, or one family used across many weights and widths.
- These values are starting points. Check them in the screenshot critique.

- **Fits:** most concepts with a clear voice.
- **Doesn't fit:** content that needs long reading. Keep body text plain there.

## Layout and pace

- Full-viewport chapters or scenes, driven by scroll.
- Pinned or scrubbed sequences for one idea that needs time.
- An occasional horizontal section for a series of items.
- Editorial asymmetric grids with intentional breaks, where one element crosses the grid on purpose.
- The footer as a finale. It closes the story with a last motif and one clear next action. It is not a list of links dumped at the bottom.
- Rest areas. After each intense moment, give the visitor a quieter screen.

## Color and texture

- Very restrained palettes: a near-black or off-white ground plus one accent. Add a second neutral only when needed.
- Let texture do the work that extra colors would do: grain, a post-process such as chromatic aberration, frost, displacement, or matcap shading. Keep the texture consistent with the palette.
- Fix the color roles early: ground, ink, accent, muted, focus. The accent appears rarely, so it means something.

## Motion feel

- GSAP timelines with ScrollTrigger. Lenis for smooth scroll, where it supports the concept.
- Ease-out curves such as expo or quart dominate entrances.
- Masked line reveals for headlines.
- Momentum and damping: motion continues briefly after input stops. This makes the page feel heavy or light, depending on the concept.
- Durations are starting points, not rules: reveals about 0.8 to 1.2 seconds, stagger about 0.05 to 0.12 seconds, micro-interactions about 0.15 to 0.3 seconds.
- Name each moment's easing in code, so the timing has a reason and changes as one unit. See `references/motion.md`.

## Transitions

- Scene-to-scene transitions as a shader on a persistent canvas, or as DOM page transitions. See `references/transitions.md`.
- Menus as full-screen moments, not small dropdowns.
- A transition should say something about the concept. If it doesn't, cut it.

## Intros

- The intro is part of the experience. It renders live and flows into the first scene.
- Wait only for the first real content: fonts, and the first image or video frame. Do not wait for the whole site.
- How often the intro plays depends on how often visitors come. See Repeat visits in `references/loaders.md`.

## Details judges notice

- A focus style that matches the palette and is visible on every background.
- A selection color taken from the palette.
- Cursor states that add information: drag, loading, text input, a direction. The state change is never the only signal.
- A favicon and page title that change per page.
- A designed 404 page in the same voice, with a way back.
- A sound toggle, off by default, that is easy to find.
- A footer that works as a finale.
- A meta and Open Graph image made from the same concept.

## Mode switches

When the concept has two versions of the site (CV and story, day and night, data and feeling):

- One click on either control switches the whole page to that mode, fully. No half state after a click. The split view is the starting state, not a mode.
- Both controls are real buttons with `aria-pressed`. A control that looks like a mode button never scrolls instead.
- Show each control once per screen. If the hero has the pair, hide the header pair while the hero is on screen.
- The mode changes content, not only color. In the plain mode, the first screen holds the name, role and an index of the content, each item linked to its section.
- The mode survives in the URL (`?mode=plain`), and opening that URL suppresses intro animations that would show the other mode.
- Every counter and score that measures mode use counts by the mode the visitor chose. Count by visual position only after the visitor has dragged the control themselves.

## First screen for a person

On a portfolio or personal site, the person's name is visible at statement size or larger on the first screen in every mode. A joke headline can stay if the name sits right under it.

## Where the distinction lives

`SKILL.md` step 4 asks for one shape: a moment, a system, or a sequence. Award sites often show the moment shape, because it photographs well. That doesn't make it the right shape for every brief.

| Shape | Fits when | Doesn't fit when |
|---|---|---|
| Moment | The visitor comes once or rarely, to be shown something. One page, one story. | The visitor comes to do a task, or comes back every week. The moment becomes a toll they pay each visit. |
| System | Many pages, a lot of content, return visitors, a task-first visitor, a calm brand, a small budget, or a light refresh of an existing site. | The brief asks for one unforgettable first impression, and the site is gone after one visit. |
| Sequence | The site is a story or a place to explore, and each chapter has something new to show. | The chapters would need different mechanics. Pick one mechanic or pick another shape. |

A site can mix shapes: a system across the site with one moment on the home page. That is a moment plus a system, so write both. Keep the moment out of the path the visitor takes to the main action.

### Systems

A system is quieter than a moment, but no less specific. It is a rule a designer could apply to a page that doesn't exist yet. Forms it can take:

- The concept object behaves the same way everywhere: every list is a log, every image sits on the same line, every link leaves the same trace.
- A type rule: one face in many widths, where the width carries meaning, or display type that always breaks at the same place.
- A layout rule: one grid break repeated with variations, or one element that always crosses the grid on purpose.
- One motion grammar: every element enters along the same axis, with the same ease, for the same reason.
- A detail that repeats with variation: each project gets its own procedural mark, each page its own favicon state.
- A material treatment: one grain, crop, and grade on every image, so any image is recognizable as this site's.

Test: show a screenshot of a random section, with the logo cropped out. If someone who has seen the home page can say it's the same site, the system works.

### Moments

Choose one, or two at most, from this list. A sequence uses one mechanic from it across chapters. Build it from the concept. Do not add one because it is popular.

- An object that responds physically to the cursor.
- A scroll that loops back on itself.
- Particles that re-form into a new shape for each choice.
- A unique procedural object for each project.
- A shader transition between scenes that looks like a material.
- A hover that reveals the interior of an image through a mask.
- Audio that drives visuals.
- A scene built from the brand's own geometry.
- Text that scrambles or glitches as part of the concept.
- A pointer-driven fluid used as a mask.

Every moment needs a reduced-motion version and a touch version. Costs and fallbacks are in `references/techniques.md`.

## Mobile

- Plan the touch version early, in DESIGN.md.
- A cursor-driven idea needs a designed touch equivalent: a drag, a tap to toggle, or a scroll-tied version. Do not just remove it.
- Reduce the number of scenes, not the story.
- Check the first screen at 390px wide before anything else.

## Performance craft

- Set budgets before building: frame rate on a mid-range phone, first-load weight, and draw calls.
- Fake expensive effects. Use matcaps instead of real reflections, billboarded bloom, a fake depth of field, and simulations at a fraction of screen resolution.
- Use one renderer. Pause off-screen rendering. Cap pixel density.

## Craft signals

- Few effects, each tied to the concept.
- Final polish is small: timing, easing, copy, and spacing. It is not more effects.
- The site still works if you remove any single effect.

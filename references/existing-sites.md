# Redesigning an Existing Site

When the project already has a site, the owner already lives with it. Some of it they chose on purpose and like. Audit what is there before you write a concept, so the new design builds on what works and replaces only what you have a reason to replace.

## Audit before the concept

Run the site, open it on a phone and on a desktop, and read the code. Write down what you find under these headings. Record the results in DESIGN.md section 13.

- **Interactions and motion.** Every hover, tilt, click, drag, entrance, transition, and scroll effect, with where it lives. Small ones count: a card that tilts, a photo that sharpens on hover, a grid that fades in. The owner may care about these more than about the hero.
- **Brand marks and type.** The logo, the wordmark and the typeface it is set in, the favicon, and the Open Graph image. Note which typefaces are licensed files in the repo, which come from a font service, and which are system fonts.
- **Content and its source of truth.** For each section, is the content real or placeholder? Where does the real version live: the code, a CMS, a code repository, a live profile, a JSON file? If two sources disagree, note both and ask which one wins. Do not copy numbers or claims from one page to another without checking the source.
- **Assets.** File weight, dimensions, and format of every image and video. Note originals served at full size, thumbnails too small for high-density screens, and the same image cropped differently in two places.
- **Bugs.** Broken links, console errors, overflow at 390px, focus traps, scroll positions that carry over between pages. Fix these whatever the redesign decides.
- **Legal and consent elements.** Cookie or consent banners, privacy and terms pages, analytics, ads, and embeds. Note which third-party scripts each banner or notice belongs to. These are not only design decisions (see below).
- **Structure.** Routes, navigation, redirects, and URLs that other sites link to. Keep existing URLs working, or redirect them.

Run `node <skill-dir>/scripts/screenshot.mjs <url>` on the current site and keep the captures. They are the "before" for the owner and for you.

## Turn the audit into one open question

Ask about the audit in the same single brief round, described in `SKILL.md` "Start here". Do not add a second round.

- **List what you found, not fixed options.** "The current site has a tilting profile card, a zoom on gallery photos on hover, a fade-in on the project list, a display typeface on the wordmark, and a theme toggle. For each one, tell me: keep, replace, or remove." A short menu of four choices hides the things the owner cares about.
- **Ask which source of truth wins** for each kind of content, and which content is placeholder.
- **Ask what the owner already dislikes.** It is often one sentence, and it saves a round.

Write each answer into DESIGN.md section 13. An item with no answer stays as it is until the owner decides.

## Rules for the redesign

- **Brand marks stay.** The logo and the wordmark typeface are brand assets, not style choices. Keep them unless the owner chooses otherwise after seeing them side by side with the alternative. Render the comparison with `scripts/compare.mjs`, with the current version in the sheet. See `references/feedback.md`.
- **Replace in the same role.** When you remove something the owner liked because it no longer fits the concept, offer a new thing that does the same job. A tilt card that goes away needs another way for the portrait to answer the pointer. A removed hover needs a new hover, not none.
- **Keep the owner's words.** Reuse the owner's real copy where it fits the voice. Copy you write is a proposal: mark it `[DRAFT: confirm voice]` and list it in the hand-over, so the owner checks every new line before launch. Check every factual claim, such as a place, a count, or "all of these are…", against the content itself. See `references/copy.md`.
- **Fix asset problems before building.** Resize and compress oversized originals. Serve images with `srcset` so high-density screens get sharp files and phones get small ones. Use one shared aspect-ratio rule, so the same image crops the same way on every page.
- **Consent goes with its scripts.** A consent banner, cookie notice, or privacy page usually exists because a third-party script loads: ads, analytics, or embeds. Do not remove it, or restyle it into something a visitor can't act on, while those scripts still load. In many regions, such as the EU, EEA, and UK, that can have legal consequences. Flag it to the owner. Redesign it to be small and clear: about 15% of the first phone screen at most, with accept and reject given equal weight.
- **Keep what works.** An existing interaction that already fits the new concept is a head start, not a leftover. Restyle it with the new tokens instead of rebuilding it.
- **Match the shape to the scope.** A light refresh usually takes the system shape from `SKILL.md` step 4: a stronger rule carried through what exists, not a new set piece. If the current site already has a moment the owner wants to keep, it fills the moment role. Do not add a second one next to it.

## Before the hand-over

- Compare the new build with the "before" captures. Every item in section 13 is kept, or replaced or removed with the owner's agreement.
- List every `[DRAFT: confirm voice]` line and every changed URL in the hand-over.
- If the redesign started from someone else's code or assets, run the "Originality check" in `references/checklist.md`, git history included.

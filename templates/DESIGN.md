# DESIGN.md

*Copy this file to the project root and fill in every section. Section 13 applies only when the project already has a site. Delete the italic guidance when a section is done.*

## 1. Brief

*Who the visitor is, what they should do, what they should feel, why the site exists, what content and assets exist, and what limits apply.*

| Field | Answer |
|---|---|
| Visitor | |
| Action | |
| Feeling | |
| Purpose | |
| Content available | |
| Subject appearance (from the owner's photos or description) | |
| Hosting and domain | |
| Constraints | |

## 2. Purpose sentence

*One sentence: what should change for the visitor after they leave. If it needs three "and"s, split the site or pick one.*

>

## 3. Concept

*Two to four sentences: the mood, the material or texture, and the point of view. Then name the concept object or system, the one thing the whole site is built from.*

**Statement:**

**Concept object or system:**

## 4. Voice

*Three adjectives, each with a do and a don't. Then one sample headline and the words to avoid.*

| Adjective | Do | Don't |
|---|---|---|
| | | |

**Sample headline:**

**Words to avoid:**

## 5. Motif ledger

*Two or three motifs that carry the concept. Every section must appear in at least one row.*

| Motif | Represents | Appears in | Source or context |
|---|---|---|---|
| | | | |

## 6. Story beats

*One job per beat. Motion, 3D, and sound belong to specific beats, not to everything.*

| Beat | Job | Content | Motion/3D/sound | Pace |
|---|---|---|---|---|
| First impression | | | | |
| First interaction | | | | |
| Main reveal | | | | |
| Proof | | | | |
| Invitation | | | | |
| Exit (footer) | | | | |

**Where the distinction lives**

*Choose one shape from the brief: moment, system, or sequence. See `SKILL.md` step 4. Give the reason in terms of the visitor: are they being shown something or doing a task, and how often do they come back? Fill in the block for the chosen shape and delete the other one.*

- **Shape:** moment / system / sequence
- **Reason:**

*Moment (one, two at most) or sequence (one per chapter, all built from one mechanic). Repeat this block for each moment.*

- **What:**
- **Why it fits the concept:**
- **Cost (performance, build, content):**
- **Reduced-motion version:**
- **Mobile version:**

*System.*

- **The rule, in one sentence:**
- **Where it shows (each section and page):**
- **What a visitor notices after a minute:**
- **Still version (with motion off):**

*Chapter ledger. Optional: fill in for a scroll story, where the camera or scene changes per chapter. Reject chapters that differ only by copy: six dolly-ins aren't six scenes. See `references/techniques.md`.*

| Chapter | Section id | Scroll weight | Camera position | Target | FOV | Mobile override | World state | Reduced-motion still |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## 7. Elements and reasons

*One line per element. If an element can't name its reason, remove it.*

| Element | What it is | Reason it exists |
|---|---|---|
| Header and navigation | | |
| Hero | | |
| Typography | | |
| Color | | |
| Spacing | | |
| Loader | | |
| Motion | | |
| 3D | | |
| Illustration and visuals | | |
| Copy | | |
| Transitions and menu | | |
| Details (focus, selection, cursor, favicon, title, 404, meta image, sound toggle) | | |
| Reduced-motion toggle: `bindMotionToggle` from `recipes/motion-preference.js`, in the footer or a settings panel. Label: constant "Reduce motion", state shown with `aria-pressed` | | |

### Asset ledger

*One row per drawing, object or character made in code. Delete the block if there are none. The form brief holds proportions in numbers and the five things that identify the subject. The score comes from the asset sheet, out of 10: yours, then a fresh reviewer's or the owner's, written as `9 / 8`. The lower one counts. A main asset, which the page is built around, needs 8 or more. A supporting one needs 7 or more. Write `8 / none` if nobody else could look. See `references/asset-craft.md`.*

| Asset | Role (main / supporting) | Form brief | Route and generator file | Rounds | Score (self / reviewer) |
|---|---|---|---|---|---|
| | | | | | |

*Drawing style, if the site has illustrations: line, tones, light direction, texture, smallest detail. See `references/svg-drawing.md`.*

- **Drawing style:**

## 8. Tokens

*The token names match `recipes/tokens.css`, which every recipe uses. Keep the names. Change only the values, and write the values in the Value column.*

### Color

| Role | Token | Value | Used for |
|---|---|---|---|
| Ground | `--color-ground` | | Page background |
| Ink | `--color-ink` | | Primary text |
| Ink quiet | `--color-ink-quiet` | | Secondary text; check 4.5:1 on the ground |
| Signal | `--color-signal` | | Single accent, used sparingly |
| Line | `--color-line` | | Hairlines and borders |
| Focus | `--color-focus` | | Focus ring on dark ground; check 3:1 |
| Focus on light | `--color-focus-on-light` | | Focus ring inside `data-tone="light"` sections; check 3:1 |

### Type

| Role | Token | Family | Size | Tracking | Why |
|---|---|---|---|---|---|
| Display | `--step-5` to `--step-6`, `--track-display` | | | | |
| Body | `--step-0` | | | | |
| Label | `--step--1`, `--track-label` | | | | |

*Sizes use the fluid `--step-N` scale. Tracking uses `--track-display` for large display type and `--track-label` for small uppercase labels.*

### Space

Use `--space-1` through `--space-10`, from `recipes/tokens.css`. They are fluid.

- Chapter gap (desktop / mobile): `--space-__` / `--space-__`
- Pace notes:

### Motion

*Base tokens: `--ease-out-expo`, `--ease-out-quart`, `--ease-in-out-quint`, `--dur-micro`, `--dur-reveal`, `--dur-scene`, `--stagger`. Each named moment maps to these. If a moment needs a new value, add a token to `tokens.css` and write its name in the Token column.*

| Name | Token | Duration | Ease | Used for |
|---|---|---|---|---|
| intro-settle | `--dur-scene`, `--ease-out-expo` | | | |
| reveal-slow | `--dur-reveal`, `--ease-out-expo` | | | |
| micro | `--dur-micro`, `--ease-out-quart` | | | |
| stagger | `--stagger` | | | |

### 3D look

*Delete if the site has no 3D. See `references/3d-look.md`. Write observable statements, not adjectives.*

- **Visual contract (3 to 6 statements a screenshot can confirm or refute):**
- **Key light direction, and what motivates it:**
- **Tone mapping and exposure, and why:**
- **Vertical FOV in degrees (and the portrait override), and camera envelope (closest, design, farthest, smallest window):**
- **Environment:**
- **Post-processing passes, with cost:**
- **What is faked, and how:**

## 9. Stack

*The recommended stack, the reason for it, and whether the user confirmed it.*

- **Choice:**
- **Reason:**
- **Hosting target:**
- **Confirmed by user:** yes / no

## 10. Fallbacks

*What each feature does when the visitor needs it off or it can't run.*

| Feature | Reduced motion | No WebGL | Touch / mobile | Keyboard |
|---|---|---|---|---|
| Moment, sequence, or system rule | | | | |
| Loader | | | | |
| Transitions | | | | |
| Menu | | | | |
| Sound | | | | |
| Reduced-motion toggle | Pressed state shows the setting | Not affected | Same button, at least 44px | Real button; Enter or Space toggles |

## 11. Anti-generic check

*Run `references/anti-generic.md`. Record each failed item and what changed.*

| Check | Result | Change made |
|---|---|---|
| Template test (one screenshot) | | |
| Generic defaults table | | |
| One-change rule applied | | |
| Originality check (`references/checklist.md`, "Originality check") | | |

## 12. Critique log

*One row per round. Scores are 1 to 10 self-assessment. See `references/critique.md`.*

| Round | Scores (Design / Usability / Creativity / Content) | Top fixes | Done |
|---|---|---|---|
| 1 | | | |
| 2 | | | |

## 13. Existing site audit

*Only when the project already has a site. Fill this in before the concept, from the audit in `references/existing-sites.md`. One row per interaction, asset, typeface, brand mark, content source, or consent element found. The owner's answer decides. An item with no answer stays as it is.*

| Item found | Where | Owner's answer (keep / replace / remove) | Replacement in the same role |
|---|---|---|---|
| | | | |

**Content source of truth:** *for each kind of content, where the real version lives and which source wins.*

**Placeholder content:**

**Agent-written copy awaiting confirmation (`[DRAFT: confirm voice]`):**

## 14. Interactions

*One row per input on each interactive object. Say what happens for pointer, touch, and keyboard, and under reduced motion. The native context menu, text selection, and scrolling are overridden only inside the object's area. See `references/interaction.md`.*

| Object | Input | Response | Touch equivalent | Keyboard or visible alternative | Reduced motion |
|---|---|---|---|---|---|
| | Hover / pointer move | | | | |
| | Primary click or press-and-hold | | | | |
| | Secondary click | | | | |

## 15. Owner decisions

*One row per taste choice settled with the owner. List the options shown, including the current one, and where the comparison sheet is saved. See `references/feedback.md`.*

| Round | Decision | Options shown | Choice | Sheet |
|---|---|---|---|---|
| | | | | |

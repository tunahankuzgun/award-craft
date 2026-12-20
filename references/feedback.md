# Owner Review Rounds

Screenshots show what a page looks like. Only the owner, using it, shows whether it is right. Plan for review rounds from the first working build, and make each round short and decisive.

## Give a running preview early

- After the first working build, give the owner a URL they can open: a local network address, a tunnel, or a preview deploy. Do not wait for the critique loop to finish.
- Ask them to use it on their own phone as well as a desktop. Hands-on use finds what screenshots miss: hover effects nobody sees on touch, a gesture that fights scrolling, a banner that covers the first screen, text too small to read in a hand.
- Say what is unfinished, so the round is spent on what is ready.
- Serve the preview from a finished build, not from the dev server you are editing. The owner then never meets a half-made change. Update it after each checked fix, and say what to do to see it: refresh, or open a new tab.
- Mention anything that is meant to look or behave in an unexpected way. If the owner still reports it, treat the design as unclear and change it. Don't only explain it again.
- Screenshot scores from `references/critique.md` do not replace this round. Run both.

## Sort every piece of feedback

Write each comment down, then put it in one of two groups.

| Kind | Examples | What to do |
|---|---|---|
| **Fix** | Broken, cut off, unreadable, slow, wrong fact, wrong photo, scroll jumps, a gesture that does nothing | Just do it. Report it as done in the next round. Do not ask for permission. |
| **Taste choice** | Typeface or wordmark, how much something moves, hover style, how a grid enters, what a click on the signature object does, copy tone | Show options rendered side by side, and let the owner pick. |

A comment can be both. "The title looks cramped on my phone" is a fix (it must fit) and may hide a taste choice (a different face or size). Fix the first part and offer options for the second.

## Show taste choices as rendered options

- Words don't settle taste. "A heavier serif" means different things to two people. A rendered sheet settles it in one look.
- Render two to four options with `scripts/compare.mjs`: `node <skill-dir>/scripts/compare.mjs --init <dir>` writes a starter sheet; fill one labelled cell per option, then render it with `node <skill-dir>/scripts/compare.mjs <dir>/options.html`. Label every cell with a letter, so the owner can answer "B".
- Options must differ in something material: ground, material, light, composition, or type. Three accent colors on one layout is one option, not three.
- Before you make the options, write a short list of three clichés to exclude for this project (see `references/anti-generic.md`). Check each option against it.
- Always include the current option. On an existing site, include the original as well, if it differs from the current one. The owner often picks it, or a mix of it and something new.
- Use the real content in every cell: the real wordmark, the real headline, the real photo. Placeholder text hides how a face handles the actual letters.
- For motion and interaction, a still sheet isn't enough. Put the options behind a temporary switch in the preview (a query parameter such as `?hover=b` works), and remove the switch once the owner chooses.

## One round, one message

- Batch every question for a round into one message: the fixes done, then the taste choices with their sheets, then anything you need from the owner (content, assets, confirmations).
- Do not ask questions one at a time between builds. Each round costs the owner attention, so make it count.
- List every `[DRAFT: confirm voice]` line in the same message. See `references/copy.md`.

## Log decisions

Record every taste decision in DESIGN.md section 15: the decision, the options shown, the choice, and where the sheet is saved. Then do not reopen it unless the owner does. If a later change touches a decided item, say so in the round message.

## When the owner rejects a direction

- Do not swing to the opposite extreme. "Too much movement" means less of it, not none. Tune in measured steps, as in `references/motion.md` (Amplitude), and measure from captures as in `references/critique.md`.
- If two rounds of steps still miss, the problem is the direction, not the amount. Offer two or three different directions as rendered options instead.
- When you remove something the owner liked in the process, offer a replacement in the same role. See `references/existing-sites.md`.

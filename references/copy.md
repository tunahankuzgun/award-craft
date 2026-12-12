# Copy and Voice

Copy is part of the concept. Content is 10% of the Awwwards score, but it carries the story. Motion cannot rescue weak copy.

## Voice from the concept

Write three adjectives that come from the concept. For each one, give one thing to do and one thing not to do.

| Adjective | Do | Don't |
|---|---|---|
| Calm | Use short sentences and plain verbs. "We build slowly." | Urgent claims. "Act now!" |
| Precise | Use numbers, dates, and named things. "Forty pages in two weeks." | Vague claims. "Best in class." |
| Warm | Address the visitor as "you" once per section. | Over-friendly filler. "We're so excited!" |

Record the three adjectives in DESIGN.md section 4.

## Headlines

- Keep them specific, concrete, short, and about one idea. Aim for under eight words on a main headline.
- Write five options for each main headline, then pick one. Say why it fits the concept.
- Test: could a competitor use this sentence unchanged? If yes, rewrite it.

## Names

If the site has no name yet, the name is a taste choice. Offer three or four with a reason for and against each, and settle it before the share image, the domain, and the metadata.

- It fits the first headline without repeating it, and doesn't give away the main reveal.
- It isn't confused with a menu label, or with a well-known product or tool.
- Keep it in as few places as possible. After a rename, search the project for the old one.

## Body

- Use short paragraphs of two or three sentences.
- Make real claims, with a detail or a source behind them. No filler.
- Check every claim against the real content: places, counts, dates, and words like "all" or "every". A caption that says where all the photos were taken is wrong if one was taken elsewhere.
- Claims about the world (science, history, how things work) need a source, also when the rest of the content is invented. Look them up while writing, and note the source in DESIGN.md. List any you could not check in the hand-over.
- Invitations do not list who is welcome. "Founders, designers and curious people welcome" reads as a filter on everyone else. Invite with the action instead: "Write to us about a project."
- One idea per paragraph.
- Stop when the point is made.

## Microcopy

- **Buttons.** Start with a verb and name the result. "Book a call," not "Submit."
- **Loader stages.** Name what is happening in plain terms. Keep progress honest. If the stages are poetic, keep the percentage plain.
- **Menu.** Use plain labels for navigation, even when the page voice is poetic.
- **Errors.** Say what happened and what to do next. Don't blame the visitor.
- **404 page.** One line in the voice, one link back, and the concept visible.
- **Cursor labels.** One or two words, such as "Drag" or "Next." A label must add information the cursor alone does not give. A "View" label on something that is obviously clickable adds nothing.
- **Interaction hints.** Write one short hint per input type: one for mouse, one for touch. Show each only where it applies, for example with `(hover: hover)`. Be honest about what works. If a hold only works while the finger stays still, write "Press and hold", not "Drag". Hide the hint when the interaction is off. See `references/interaction.md`.
- **Sound toggle.** Use a constant visible label, "Sound," with `aria-pressed` for the state. Show the state visually too, for example with an icon, so it does not depend on color. A ring that is empty when off and filled when on keeps the same size in both states. Do not change the label to "Sound: off" or "Sound: on". Either pattern is valid: a constant label with `aria-pressed`, or a label that changes with no `aria-pressed` (as the marquee does). Pick one per control, and never both on the same control.
- **State indicators.** A state indicator reserves its space in every state. A toggle that grows a dot or swaps to a longer label shifts everything beside it. Show an empty ring when off and a filled one when on, or give the labels a fixed width.

## Copy as part of the motif system

- Repeat a word or phrase from the motif ledger, at most once per section, so the copy carries the concept.
- Let copy and motion share a beat. A headline should reveal on the same beat as the image it describes.

## Length budgets per story beat

| Beat | Budget |
|---|---|
| First impression | One headline under eight words, and one line under twenty words. |
| First interaction | One label and one hint. |
| Main reveal | One headline and up to sixty words. |
| Proof | Three to five items, each under twenty-five words. |
| Invitation | One headline and one action. |
| Exit (footer) | One line, the contact route, and one link. |

## Placeholders

- No lorem ipsum. Write real draft copy in the voice.
- Mark gaps clearly, as `[TODO: client copy]`.
- Never invent client names, testimonials, numbers, or awards. Use a marked placeholder for proof until the user supplies it.
- Lines you write in the owner's own voice, such as an about line or a sign-off, are drafts. Mark them, for example `[DRAFT: confirm voice]`, and list them in the handover so the owner confirms or rewrites them.

## Alt text is writing

- Describe what the image does in the story, not only what it shows.
- Decorative images get an empty `alt`.

## Patterns to rewrite

Each of these passed a quick read and failed a review:

- **Mirrored pairs.** "A does X. B does Y." or "The numbers tell me which won. How people feel tells me what's next." Write the chain of events with the person as the subject instead.
- **The person is missing.** The subject is a club, a price or a form, not the person who did the work. On a portfolio, every story line names what the person did.
- **Ramp sentences.** "The data taught me one thing clearly." Cut them and state the thing.
- **Fortune-cookie closers.** "One pause can change a whole line." Replace with what they made or did.
- **Calques.** Phrases translated word for word from the writer's language, such as "take a decision" or "do a survey" in English. Name the real thing: "decide" or "run a survey".
- **Missing context for a foreign reader.** A local reference the reader can't decode, such as a price in a local currency or a local institution's name with no line to explain it. Add the one line of context the reader needs.
- **Facts that drift.** "10K+ viewers" when the source says views. Check every number against the brief.

## Claims about the site itself

Privacy, storage and counting lines must match the code. If the page writes to `sessionStorage`, it does not say "nothing is stored". Write "Counted in this browser tab only. Nothing is sent anywhere."

## Copy audit

Before delivery, run a copy audit: a copy-only review, separate from the design critique. Give it to a fresh subagent that did not write the copy, or to the user if the user wrote it. Audit every string: title tag, meta description, nav labels, button labels, aria labels, script-written strings and headlines. Record each finding as location, current text, problem, severity and rewrite.

## Words to avoid

See the buzzword list in `references/anti-generic.md`.

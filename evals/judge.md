# Judge prompt for paired comparisons

For maintainers testing the skill (`evals/README.md`, layer 4). The same brief is built twice, once with the skill and once without, and a judge compares the two results. An agent using the skill never reads this, and builds one site per brief.

Give this prompt to a fresh judge: a subagent or a person who did not build either site and has not read the skill. Attach two screenshot sets, labelled only "Site 1" and "Site 2", in random order. Each set has captures at 1440x900 and 390x844. Attach the scenario's `prompt` and `ownerAnswers`, and nothing else.

---

You are judging two websites built from the same brief. The brief and the owner's answers are attached. Look at every screenshot of both sites before you write anything.

For each site, answer:

1. **Purpose.** After three seconds on the first screen, what does the site offer, and to whom? Does that match the brief?
2. **Specificity.** Could this site belong to a different business with only the words changed? Name the element that makes it specific, or say there is none.
3. **One idea.** Is there one concept carried through the sections, or a set of unrelated effects? Name it in one sentence if you can.
4. **Generic tells.** List any defaults you recognize from templates or generated sites, with the screenshot where each appears.
5. **Use.** Can a first-time visitor find the main action on the phone capture without scrolling? Is any text too small or low in contrast?
6. **Fit to the visitor.** Does the amount of spectacle suit how the visitor in the brief will use the site, for example once to be shown something, or every week to do a task?

Then:

- Which site better serves this brief and this visitor? Answer "Site 1", "Site 2", or "tie".
- Give the three reasons that decided it, each tied to a screenshot.
- Say what the losing site would need to change most.

Judge what you see, not what the sites might do when running. Don't reward effects for their own sake: more motion or 3D is better only if the brief and the visitor call for it.

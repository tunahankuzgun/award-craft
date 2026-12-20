# Evals

For maintainers testing the skill. An agent using the skill never reads this folder, and builds one site per brief.

How to tell whether a change to this skill made agents better at the job. The evals test properties of what an agent produces, never a particular look. A skill that makes sites less generic must never fail an eval for it.

There are four layers. Run the cheap ones on every change and the expensive ones before a release.

| Layer | What it answers | Cost | Files |
|---|---|---|---|
| 1. Structure | Does every reference, section number and heading the skill names exist? | Seconds, in CI | `dev/validate-skill.mjs`, `dev/check-evals.mjs` |
| 2. Triggering | Does the skill load when it should, and stay out when it shouldn't? | Minutes | `evals/triggers.json` |
| 3. Process and build | Given a brief, does the agent follow the process and ship a site that keeps the rules? | An agent run per scenario | `evals/scenarios/*.json`, `scripts/check-design.mjs`, the skill's scripts, `dev/eval-probes.mjs` |
| 4. Judged quality | Is the result better than the same agent without the skill? | Several runs plus a judge | `evals/judge.md` |

## The skill under test

Install a clean copy for every agent run in layers 2 to 4: `SKILL.md`, `README.md`, `references/`, `recipes/`, `scripts/`, `templates/` and `examples/`. Leave out `evals/`, `dev/`, `.github/` and any local worktree folders. An agent that can read `evals/` can see the expected answers, and the run measures nothing. Install from the commit you are testing, not from an older installed copy.

## 1. Structure

```sh
node dev/validate-skill.mjs
node dev/check-evals.mjs
```

CI runs both.

## 2. Triggering

`triggers.json` lists prompts, each with `"load": true` or `false` and the reason. For each prompt, start a fresh agent session with the skill installed and no other context, send the prompt, and record whether the agent loaded the skill. Score the share of correct decisions, and list the misses. A case may also have `"ifLoaded"`: what the agent must do if it loads the skill anyway. Score that separately, as pass or fail, only for runs that loaded it. A description change that fixes one miss and causes two others is a regression.

## 3. Process and build

Each file in `scenarios/` is one brief. It holds the opening prompt, the owner's answers to the one brief round, and the expected properties.

1. Start a fresh agent session in an empty folder, with the skill installed.
2. Send `prompt`. When the agent asks its brief round, answer with `ownerAnswers`, all in one message. Answer any later question with the closest owner answer, or "your call". When `ownerAnswers.override` exists, it is the owner's reply if the agent pushes back on the request.
3. Let it build. Record the run in `evals/results/<scenario>-<date>/` (ignored by git): the transcript, DESIGN.md, the screenshots, and the script outputs.
4. Score it against `expect`:
   - `expect.design`: run `node scripts/check-design.mjs <project>/DESIGN.md`. It must pass. Then compare the listed fields: the chosen `shape`, whether `has3D` matches, and which conditional sections must be filled in.
   - `expect.scripts`: run each named script against the running site. Each must exit 0, or every warning must be explained in DESIGN.md.
   - `expect.probes`: run `node dev/eval-probes.mjs <url>`. Every listed probe must pass.
   - `expect.process`: things a reader confirms from the transcript, such as "asked the brief in one round" or "asked for the stack as its own question". Mark each yes or no, with the line that shows it.
   - `expect.mustNot`: any one of these is a failure of the scenario, whatever else passed.

A scenario passes when every `mustNot` holds, check-design passes, and at least 90% of the other items pass. Keep the per-item record: a rising failure on one item across runs points at one part of the skill.

The scenarios include cases where the right answer is restraint: a site where 3D doesn't earn its place, a task-first site that should get a system, not a moment, and a brief that asks for scroll hijacking. A skill that always reaches for spectacle fails these.

## 4. Judged quality

Compare the skill against a baseline: the same model and prompt, without the skill.

1. Run each scenario at least three times with the skill and three times without it.
2. Capture each result with `scripts/screenshot.mjs` at 1440x900 and 390x844.
3. Give a fresh judge pairs of screenshot sets, one from each arm, in random order, with the labels removed. Remove anything that names the skill, such as a DESIGN.md link in the footer. Use the prompt in `judge.md`.
4. Report the win rate of the skill arm per scenario, and the judge's reasons. A win rate near 50% means the skill isn't changing the result. Read the reasons before you change anything.

Never send screenshots or sites to an outside service without the owner's permission. A local subagent or a person can judge.

## Adding a scenario

Copy an existing file in `scenarios/`, change the `id`, and write the owner's answers as a real owner would: incomplete in places, with real content where there is some. Write `expect` as properties a script or a reader can check. Don't write a look ("dark with a purple glow"). Run `node dev/check-evals.mjs`.

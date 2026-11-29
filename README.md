# award-craft

An agent skill for designing and building original, accessible, award-level websites: cinematic brand sites, portfolios, landing pages, and interactive stories. It gives the agent a purpose-first process, distilled craft patterns, code recipes, and a screenshot critique loop. It does not copy existing sites.

Not affiliated with Awwwards. The skill uses Awwwards' public scoring weights as a self-assessment rubric.

## What's inside

| Path | Contents |
| --- | --- |
| `SKILL.md` | The entry point: the step-by-step process, non-negotiable accessibility and performance rules, and the definition of done. |
| `references/` | Fourteen topic guides: patterns, techniques, color, typography, spacing, motion, 3D, transitions, loaders, illustration, copy, critique, and a final checklist. |
| `recipes/` | Starter JavaScript and CSS files, such as smooth scroll, line reveals, page loaders, marquees, and WebGL image effects. Each is a starting point, with its reduced-motion path kept in place. |
| `templates/` | `DESIGN.md`, the design document the agent fills in for each project. |
| `examples/` | A filled-in example brief. |
| `scripts/` | `screenshot.mjs`, which captures a page at several scroll stops and widths for review. |

## Install

### With the Skills CLI (recommended)

```sh
npx skills add tunahankuzgun/award-craft
```

The CLI asks which agents to install it for and whether to install it for the current project or for your user. To skip the questions and install it for all your projects:

```sh
npx skills add tunahankuzgun/award-craft -g -a opencode -a claude-code -y
```

Update it later with `npx skills update award-craft`, and remove it with `npx skills remove award-craft`. Add `-g` to either if you installed it globally. The Skills CLI needs Node.js 22.20 or later. In Windows PowerShell, type `npx.cmd` instead of `npx` if script execution is blocked.

### Manually

This repository is the skill folder itself. Its folder name, `award-craft`, is the skill's ID, so keep that name. Clone it into one of these locations:

- `~/.agents/skills/award-craft/` for OpenCode and other tools that read that folder.
- `~/.claude/skills/award-craft/` for Claude Code.

```sh
git clone https://github.com/tunahankuzgun/award-craft ~/.agents/skills/award-craft
```

Run `git pull` in that folder to update it.

## Use

- In OpenCode, mention the skill in a prompt: `@award-craft build a portfolio site for ...`.
- In Claude Code, run `/award-craft` or describe the task. The agent may also load the skill on its own when the task matches.

The agent starts with one round of brief questions about the visitor, the goal, the content, and the constraints. It chooses the stack after the concept is agreed, not before.

## Dependencies

The skill bundles no third-party code. When the agent builds a site, it installs only what the chosen stack needs, in that project. For example:

```sh
npm i gsap lenis three
```

For the screenshot critique loop, run these from the project root:

```sh
npm i -D playwright
npx playwright install chromium        # add firefox webkit to check other engines
```

The recipes and the screenshot script need Node.js 18 or later.

## License

MIT. See [LICENSE](LICENSE).

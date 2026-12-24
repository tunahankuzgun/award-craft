# award-craft

An agent skill for designing and building original, accessible, award-level websites: cinematic brand sites, portfolios, landing pages, and interactive stories. It gives the agent a purpose-first process, distilled craft patterns, code recipes, and a screenshot critique loop. It does not copy existing sites.

Not affiliated with Awwwards. The skill uses Awwwards' public scoring weights as a self-assessment rubric.

Current version: 1.1.0. See `CHANGELOG.md`.

## What's inside

| Path | Contents |
| --- | --- |
| `SKILL.md` | The entry point: the step-by-step process, non-negotiable accessibility and performance rules, and the definition of done. |
| `references/` | Twenty-two topic guides: patterns, techniques, color, typography, spacing, motion, 3D, 3D look, transitions, loaders, illustration, making assets in code, modeling, SVG drawing, copy, critique, a final checklist, generic defaults to avoid, redesigning an existing site, pointer and touch interaction, component frameworks and routers, and owner review rounds. |
| `recipes/` | Starter JavaScript and CSS files, such as smooth scroll, line reveals, page loaders, marquees, WebGL image effects, press-and-hold and long-press gestures (`press-gestures.js`), scroll lock for menus and dialogs (`scroll-lock.js`), and a set for making assets with no model files or reference images: `forms.js`, `surface.js` and `studio.js` for 3D, `svg-kit.js` and `form-to-svg.js` for drawings. Each is a starting point, with its reduced-motion path kept in place. |
| `templates/` | `DESIGN.md`, the design document the agent fills in for each project. |
| `examples/` | A filled-in example brief. |
| `scripts/` | `screenshot.mjs`, which captures a page at several scroll stops and widths for review. `compare.mjs`, which renders labelled options side by side, so the owner can choose a typeface or a hover style by looking. `route-check.mjs`, which checks scroll position after navigation and sideways overflow on each route. `frame-metrics.mjs`, which measures a canvas scene: draw calls at rest, pixel ratio, frame timing, and image statistics, with optional layer ablation. `scroll-signature.mjs`, which checks that a scroll depth looks the same forward, backward, by a jump, and after a reload. `asset-sheet.mjs`, which renders one drawing or 3D object alone, in clay, silhouette, low light, close-up and small sizes, and measures common faults. `check-design.mjs`, which checks a filled-in DESIGN.md against the process. |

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

This repository is the skill folder itself. Its folder name, `award-craft`, is the skill's ID, so keep that name. Download it and put it in one of these locations:

- `~/.agents/skills/award-craft/` for OpenCode and other tools that read that folder.
- `~/.claude/skills/award-craft/` for Claude Code.

## Use

- In OpenCode, mention the skill in a prompt: `@award-craft build a portfolio site for ...`.
- In Claude Code, run `/award-craft` or describe the task. The agent may also load the skill on its own when the task matches.

The agent starts with one round of brief questions about the visitor, the goal, the content, and the constraints. It chooses the stack after the concept is agreed, not before. It doesn't force a big set piece on every site. From the brief, it decides whether the site stands out through one moment, a sequence of moments, or a system: a rule carried through every page, which suits task-first and content-heavy sites. When the project already has a site, the agent audits it first and asks what to keep, replace, or remove in the same round.

## Dependencies

The skill bundles no third-party code. When the agent builds a site, it installs only what the chosen stack needs, in that project. For example:

```sh
npm i gsap lenis three
```

For the screenshot critique loop, the option sheets, the asset sheets, and the route check, run these from the project root:

```sh
npm i -D playwright
npx playwright install chromium        # add firefox webkit to check other engines
```

The recipes and the scripts need Node.js 18 or later.

## Development

`dev/` holds tools for maintaining the skill. The agent that uses the skill never runs them. Before you commit, run:

```sh
node dev/validate-skill.mjs
```

It checks that every file the skill names exists, that every reference and script is reachable from `SKILL.md`, that every recipe has a row in `recipes/README.md`, that every DESIGN.md section number and quoted heading points at something real, and that every script parses. CI runs it on each push and pull request.

## License

MIT. See [LICENSE](LICENSE).

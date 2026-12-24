# Changelog

The version is in `SKILL.md`, under `metadata.version`. Each release is a git tag.

## 1.1.0

Better assets. The skill can now make 3D objects and illustrations of any subject that hold up on their own, with no reference images, model files or 3D program.

- New guides: `references/asset-craft.md` (form brief, choice of route, passes, scoring), `references/modeling.md` (assembled, turned, folded, soft, repeated and rule-built forms), and `references/svg-drawing.md`.
- New recipes: `forms.js`, `surface.js` and `studio.js` for 3D, `svg-kit.js` and `form-to-svg.js` for drawings.
- New script: `asset-sheet.mjs` renders one asset alone and measures facets (also in the close-ups), flat-shaded curves, inside-out parts, holes, thin walls, flat materials and primitive-heavy drawings.
- Every asset is scored alone, by a fresh reviewer, before it goes on a page: 8 out of 10 for a main asset, 7 for a supporting one. DESIGN.md section 7 has an asset ledger, and `check-design.mjs` checks it.
- The 3D guide no longer recommends stacking primitives.

## 1.0.1

- Removed the maintainer evals and their probes. An installed copy no longer ships test scenarios with expected answers.

## 1.0.0

First tagged release.

- A purpose-first process: brief, concept, motifs, shape, critique, and delivery.
- A `DESIGN.md` template and a worked example.
- Reference guides for motion, 3D look, techniques, patterns, typography, copy, and existing sites.
- Recipes for smooth scroll, camera rails, GL images, scroll lock, and motion preference.
- Scripts for screenshots, option comparisons, route checks, frame metrics, scroll signatures, and DESIGN.md checks.
- A validator, CI, and evals for triggering, process, build properties, and judged quality.

# Asset craft

How to make the pictures, not only judge them: every drawing, object, character and texture this skill generates in code. Nothing here needs a reference image, a model file, an image generator, or a 3D program. It needs a clear idea of the subject, the right construction, and several rounds of looking.

Read this first. Then read the file for the route you chose: `references/modeling.md` for a 3D form, `references/svg-drawing.md` for a drawing.

The method is the same for any subject: a product, a building, a plant, a tool, a person, a pattern, an abstract form. The examples below are examples. Take the subject, the construction and the style from this site's concept, not from them, and not from an earlier project.

## Why generated assets look generated

- **They are built from the shapes the code offers.** Spheres, cones, ellipses and boxes stacked together. A real form has contours that no primitive has.
- **The subject was never studied.** The first idea of a chair is an icon of a chair. The details that make it a particular chair were never written down.
- **One color, one roughness, one line width.** Real surfaces and real drawings vary everywhere, for a reason.
- **Lit from everywhere.** No shadow side, so no form.
- **Judged on the page.** Type and layout carry a weak drawing, and the page score hides it.

Each step below removes one of these.

## The form brief

You have no photograph, so write down what you know before you draw. Do this for every hero asset, and record it in the asset ledger in DESIGN.md section 7.

- **Unit and proportions.** Pick one part as the unit (the head, the cup, the blade) and give everything else as a multiple of it: "the lamp shade is 1 wide and 0.7 tall, the stem 1.9 long and 0.05 thick, the foot 0.8 wide". Numbers, not adjectives.
- **Five things that make it this and not its neighbor.** A rangefinder is not just a camera: a flat top plate, the viewfinder window at one end, no hump over the lens, a small lens set off center, a shutter dial on top. An otter is not a weasel: a broad flat head, a neck as wide as the skull, a tail that starts as wide as the hips. If you can't list five, you will draw the icon.
- **The stance.** How it sits on the ground and where the weight is, or for a living thing, one line through the whole pose. Then what breaks the symmetry: a lid off center, a door ajar, a turned head.
- **Big, medium, small.** One big mass, two or three medium ones, a few small accents. Equal sizes read as a toy kit.
- **Joints.** For each pair of parts: is there a gap (panels), a seam (cloth), an overlap (petals, tiles), or do they melt (a handle into a jug)? This decides the construction.
- **Surface.** What it is made of, where it is worn, wet, thin or thick, and which way the grain runs.
- **Markings follow a cause.** Rust starts at the seams. Paint wears at the corners. Stripes wrap the limb. Write the rule, not "some rust".
- **The wrong version.** Name what a careless version would look like ("a gray box with a circle on it"), so you can recognize it on the sheet.

When the subject belongs to the owner (their pet, their shop, their product), the brief starts from their description. Ask for the five things in the single brief round. Don't guess a real animal's markings.

## Choose the route

| The asset | Route | Start from |
|---|---|---|
| A 3D object of any kind | Build it the way the real thing is made: assembled, turned, folded, melted, repeated, or by a rule | `references/modeling.md` |
| A scene, a plant, a tool, a pattern, a spot drawing from one angle | Draw it | `recipes/svg-kit.js` |
| One soft-formed subject drawn in several poses or angles, or as the flat twin of a soft 3D object | Build the form once, then draw it from each view | `recipes/form-to-svg.js` |
| A pattern, a field, a data form | A rule taken from the concept, with one place where it breaks | `references/modeling.md`, or `recipes/svg-kit.js` for a flat one |
| An icon at 16 to 24 px | By hand on the pixel grid | `references/svg-drawing.md` |

- **Start from the concept, not from the tool.** No route is the default, and a site may need no made assets at all. Type, a photograph the owner has, a texture or an empty space may serve the beat better than any object. Name the reason in the ledger.
- **One hand for the whole site.** A detailed 3D hero beside icon-like spot art looks like two sites.
- **Fewer, better.** One excellent asset and quiet type beat six average ones. If the budget covers three, make three and let the rest of the page be type and space.
- **Don't fall back to primitives to save effort.** If an asset can't reach the bar below, cut it, or replace it with type, color or a texture. That is a design decision. A weak drawing is not.

## Work in passes

Each pass answers one question. Don't start the next until the sheet says yes.

| Pass | Question | Look at |
|---|---|---|
| 1. Silhouette | Is the black shape distinct? Can a stranger name it, or, for an abstract or boxy subject, tell it from its neighbors? | The silhouette cell, and 64 px |
| 2. Form | Do the big, medium and small masses read in plain gray? | Clay, or gray for a drawing |
| 3. Structure | Is every joint made of something? Is every end finished? Does the focal part hold up close? | The close-ups |
| 4. Surface | Do color, wear, markings and grain follow the form, and vary for a reason you can name? | Low light, close-ups |
| 5. Light | One direction, a shadow side with a shape, contact with the ground? | Three quarters |
| 6. Finish | What are the last three details only this one has? | All of it |

**Try the form three ways first.** At pass 1, vary the numbers that decide character (the ratio of the big parts, the lean, the thickness, the roundness) into three versions, put the silhouettes in one row, and keep the best. It is cheap in code, and most of the quality is decided here. Keep the parameters: they give you the per-item variation later.

## The asset sheet

Look at the asset alone, before the page exists around it. Run it from the project root:

```
node <skill-dir>/scripts/asset-sheet.mjs src/assets/lamp.js                         # 3D: a module that builds the object
node <skill-dir>/scripts/asset-sheet.mjs art/harbor.svg "--zoom=boat:80,40,140,105" # one drawing, with close-ups
node <skill-dir>/scripts/asset-sheet.mjs art/a.svg art/b.svg art/c.svg              # a set, side by side
```

It needs Playwright in the project, and three for a 3D asset. The header of the script shows the module's shape.

Open the image and look at every cell. Then write down what is wrong, as a list of places: "the handle meets the body with a step", not "the top feels off". Give the sheet close-ups of the focal part (a dial, a lens, a face), one joint and one edge, because that is where generated work breaks. The script also measures what the eye misses: facets, holes, walls too thin for the grid, flat materials, and drawings made mostly of circles and boxes. A warning is something to look at, not a verdict.

Plan for four to six rounds on a hero asset, and two or three on a small one. The first sheet always looks better than it is.

## The bar

Score the asset by itself, from 0 to 2 on each line. How high it must score depends on its role:

- **Main: 8 or more.** The asset a page is built around: the hero, the concept object, anything that fills most of a screen.
- **Supporting: 7 or more.** Smaller assets beside the content: a spot drawing, a section divider, an object in a corner.

Either way, no line may be 0. Decide the role from the layout before you score, not from the score. If a supporting asset later grows into the hero, it needs an 8. Judge every line against the style you wrote down. Line art, flat shapes, geometric and abstract styles can all score 10. What the style leaves out on purpose is not a fault. What it leaves out by accident is.

1. **Likeness.** The five things from the brief are visible. A stranger names it exactly. For an abstract object, the stranger describes the quality or the rule that the brief set out to show.
2. **Form.** It has weight, a stance, and a clear order of sizes. No part shows the raw shape it was made from, unless the written style is built on that shape.
3. **Joints and details.** Edges, rims, seams, overlaps, and any face or hand hold at close-up. Parts are joined, ends are finished, and nothing floats, tears or pokes through.
4. **Surface and light.** Variation has a cause. Where the style has light: one direction, a shaped shadow side that still shows its color, and contact with the ground. Where it has none: line weight, spacing and texture do that work on purpose.
5. **Belonging.** The palette, the line and the level of detail match the other assets and the concept.

Caps, whatever the sum says:

- A stranger can't name the finished asset, or, for an abstract one, sees nothing the brief meant: at most 5.
- You can still see the ellipse, cone or box it was made from, and the written style isn't geometric: at most 6.
- One flat color with no shadow shape, where the written style didn't choose that: at most 6.
- A fault at a joint, or at the focal part: at most 6. It must be fixed in either role.

Score it yourself, then give the sheet to a fresh reviewer who has not seen the code, the brief or your score. Tell them only the written style, in one line. Ask: "What is this? What gives it away as computer-made? What would you fix first? Score it on these five lines." The lower score counts. Write both in the asset ledger as `yours / theirs`, such as `9 / 8`. If no separate reviewer is available, the owner gives the second score. If neither can, write `8 / none` and list the asset in the hand-over as not reviewed. If the score stays under its bar after the planned rounds, change the route or cut the asset. More small fixes won't save the wrong construction.

## One subject everywhere

- Export one set of parameters and palette tokens. The hero, the flat version, the favicon, the social image and the 404 drawing all read them.
- Put the assets of a page in one sheet. Same light direction, same line weight at the same display size, same number of tones, same amount of detail per area.
- Keep the generator in the project next to its output, with its seed, so the next change is an edit and not a redraw.

## Checks

- Does every hero asset have a form brief, with proportions in numbers and five identifying things?
- Was the silhouette chosen from three?
- Does every asset on the page have a sheet, and a second score, from a fresh reviewer or the owner, that meets the bar for its role?
- Is a raw circle, cone or box still recognizable where the style didn't ask for one?
- Did the subject, the construction and the style come from this concept, and not from the examples or an earlier project?
- Do the assets of the page look like one hand made them?

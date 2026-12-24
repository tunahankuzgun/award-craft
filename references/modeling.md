# Modeling in code

How to build any 3D form for a site without a model file: a product, a building, a plant, a tool, a vessel, a character, an abstract object. Read `references/asset-craft.md` first: it has the form brief, the passes and the bar. `references/3d.md` decides whether the page should have 3D at all. `references/3d-look.md` covers tone mapping, cameras and post.

## Choose the construction from the subject

Ask how the real thing is made, and build it the same way. No construction is the default. Most good objects combine two or three.

| How the real thing is made | Build it with | Examples |
|---|---|---|
| Cut, pressed, machined, assembled | Bevelled solids and gaps between them | Radio, camera, key, watch, furniture, packaging |
| Turned or thrown | A lathe with real wall thickness | Cup, bottle, lamp foot, column, wheel |
| Folded, woven, grown thin | A bent sheet: `sheet()` in `recipes/forms.js` | Leaf, petal, paper, sail, cloth, feather |
| Drawn, bent, extruded | A tube or a profile along a curve | Cable, wire, pipe, rail, stem, neon |
| Grown, cast, carved, worn soft | One skin over melted volumes: `buildForm()` in `recipes/forms.js` | Stone, fruit, bread, handle, shell, body, character |
| Made of many | One good piece, instanced with variation | Bricks, books, grass, seeds, tiles, a crowd |
| Built from a rule | Code that places or displaces by the rule | Terrain, truss, lattice, data form, city, crystal |

The wrong construction can't be polished. A camera built from melted volumes is a melted camera. Boxes stacked into a figure give a toy.

## For every construction

- **Real units and true proportions,** as named constants at the top, from the form brief.
- **Big, then medium, then small.** Look at the silhouette and the clay view before any detail. Then add the parts between the big mass and the small details: a plinth, a shoulder, a rim, a panel. Skipping them is what makes an object look like a placeholder.
- **Every edge has a radius.** A perfectly sharp edge catches no light. Give it a bevel you can see at the display size, about 1 to 2 px.
- **Every joint is made of something.** Real parts are held by a collar, a flange, a lug, a rivet, a socket, a weld, a seam, a slot or a blend. For each pair of parts, name it and build it. Two surfaces that only touch or pass through each other are the most common fault in generated objects.
- **Every end is finished.** A tube gets a rolled lip or a cap, a strap gets a buckle or a fold, a leg gets a foot, a finger gets a tip, a panel gets a returned edge. An end that just stops, or swells into a blob, gives the object away.
- **Variation follows how it was made or used.** Hammer marks overlap in rounds and differ in size, ridges fork, planks have different widths, wear sits where hands go. An even grid with a little noise on top still reads as a grid.
- **Lettering and marks** belong on most made things: a scale, a maker's name, a size. Draw it on a canvas, and use that as the `map` of a transparent plane just above the surface. Load the site's font before you draw. Blank dials and labels look unfinished.
- **Check clearances from the real camera.** A part that stands out hides what lies behind it from one side: a knob over its scale, a handle over a label. Leave room for that, and center each part in its recess with an even gap.
- **Finish the back and the underside,** if the camera or the visitor can reach them.
- **Scale cues.** Screws, stitches, a label, a grain or a wall thickness at true size tell the eye how big the thing is. Three or four are enough.
- **Break the perfection once.** One part turned, open, worn, bent or off center.
- **Separate meshes for separate materials.** Glass, metal, a lens, an eye and a label each get their own.

## Machined and assembled

- `RoundedBoxGeometry`, or `ExtrudeGeometry` with a bevel. Cut-outs belong in the extruded shape as holes, so their edges get the bevel too. Keep every hole well clear of the outline and of other holes, by several bevel widths. Closer than that, the hole can fill in without an error, so look for each opening on the sheet.
- `ExtrudeGeometry` shades its bevels and rounded sides in flat bands. Pass it through `smoothEdges(THREE, geometry)` from `recipes/forms.js`: curves turn smooth, panels stay flat, and real corners stay sharp. Three's own `toCreasedNormals` leaves streaks across large panels.
- Leave a dark gap of 0.5 to 1% of the size between panels. Put a darker body behind the gap. A line painted on the surface doesn't replace it.
- Recess screens, dials and labels, and raise buttons. Depth differences of 1 to 2% of the size are enough to catch light.
- Repeat details with `InstancedMesh`: grille holes, screws, knurling.

## Turned

- `LatheGeometry` with 64 or more segments. Give the profile a wall thickness, a rolled lip and a foot. List the points from bottom to top, or the form is inside out and disappears.
- Break the perfect circle slightly for anything made by hand.

## Sheets

- `sheet(point, options)` takes a function from `u, v` to a position. It returns two sides and a rim, so the edge has a thickness.
- Shape the outline by the width along `v`. Then bend it twice: a fold across and a droop along. A flat sheet with a leaf outline is still a sticker.
- Put veins, creases and hems into the position function, so light finds them. Paint them along `u` and `v` as well.
- Darken where something stands on it, with `ao`.

## Tubes

- `TubeGeometry` along a curve with an honest sag or bend radius. Close the ends, or bury them in a fitting.

## Melted volumes

Each part is a volume, `blend(k, a, b)` melts two together over a width `k`, and one skin is pulled over the result.

- **`k` describes the joint.** Take it from the smaller part: a third to a half of its radius for a soft merge, a sixth for a firm one, a tenth for a crease, and 0 for things that only touch. One `k` for everything gives a melted candle.
- **Blend in groups.** Join small parts with a small `k` first, then join the groups. A small part blended last with a large `k` disappears.
- **`spine`** is a bent line with a radius at each point: a handle, a branch, a horn, a limb, a spout. Use three to five points with uneven radii.
- **`turned`, `box` and `ellipsoid`** are mass inside the form. They should not be visible as such in the result.
- **`cut`** for bowls, sockets and openings, **`groove`** for a seam, a fold or a mouth, and **`displace`** for dents, bark and hammer marks.
- For a figure or an animal, build the secondary masses (shoulder, hip, cheek, wrist). Set the eyes as separate glossy meshes inside sockets, each with one highlight. Then turn the head or move one limb to break the mirror.

| Thing | Start at |
|---|---|
| One grid cell | The longest side of `bounds`, divided by `detail`. The rows below count in cells |
| `detail` | 60 to look, 110 for a page, 160 for a close-up. Build a small part on its own with tight bounds instead of raising it for everything |
| Thinnest wall | 3 cells. `stats.thin` counts points on walls under about 2 cells, and `stats.thinAt` says where. A count of 0 doesn't prove 3 cells, so check thin parts up close. Below that, use a sheet or a tube |
| Edge of a `cut` | `k` of 2 to 3 cells. A sharper lip comes out ragged, even on a thick wall |
| Vertices | 20k to 40k for a hero object, up to about 80k when it is the only one |
| Bumps with `displace` | Under a tenth of the local radius |

`stats.open` and `stats.clipped` must be 0. `clipped` means the form leaves its bounds. `open` means a field is not close to a true distance: usually a hand-written one, or a strong `scale`. Multiply its result by 0.6 to 0.8. The asset sheet reports these for you.

## Many of one thing

- Build one good piece first. A flat diamond repeated is still a flat diamond.
- Vary size, turn, bend, color and age by a seeded random per instance. Make each one respond to its neighbors: smaller toward the center, darker inside, lighter at the tip.
- Darken the base of each one. That is the occlusion that instancing doesn't give you.
- Use a second, lighter geometry for the far ones. The facet measurement skips instanced meshes, so look at the closest one yourself.

## Rule-built

- Choose a rule that comes from the concept: the tide table, the floor plan, the growth angle, the client's own data. A random noise blob is not a concept object.
- Let the rule vary slowly across the form, and give it one place where it breaks.
- Give the pieces thickness and bevels like any other object.

## Paint with causes

`buildForm()` and `sheet()` pass `paint` the position, the normal, `ao` (1 is open, 0 is enclosed), `thickness` and `curvature`. For other geometry, set vertex colors from position and normal. Let color, dirt and wear come from the form:

- Darker and more saturated in enclosed places. Dust, moss and patina gather there too.
- Lighter or worn on ridges, rims and corners.
- Warmer where light passes through: petals, thin wax, a sail, an ear.
- Break every edge between two colors with `noise` or `fbm`. An edge with a constant softness is a mask.
- `band` for stripes, rings and strata, with noise added to its coordinate, measured along the form and not along the world.

Pass palette tokens in through `hex()`, which reads `#rgb`, `#rrggbb` and `oklch()`. Two or three base colors and their mixtures are enough.

## Material

`createSurface` in `recipes/surface.js` works on any geometry. It adds bump, uneven roughness, dark creases, worn edges and light through thin parts. `SURFACES` has starting points. Three settings matter most:

- **`grainSize`**, in object units. Too large is the usual fault: real grain is finer than you think.
- **`unevenRoughness`** is what the eye reads as real. Judge it in the low-light cell. Polished metal and new paint need very little, about 0.1. More looks like stains. Go higher only for something worn, and say where the wear comes from.
- **`through`** for leaves, wax, paper and skin. It needs the key light partly behind the object.

Metal has `metalness: 1` and lives from what it reflects. Judge it with `recipes/studio.js`, which gives it a window to reflect. The dark creases and worn edges need baked `ao` and `curvature`, which only `buildForm()` and `sheet()` provide. On machined parts, the gaps and bevels do that work.

`createFur` is for grass, moss, felt, plush and coats. Give the geometry a `fur` attribute for its length, and pass a coarse geometry, since it is drawn once per layer. Leave `density` at its default unless the strands should read as blades or quills. On a phone use 10 to 14 layers.

## Light

`createStudio` in `recipes/studio.js` ties the key light, the cast shadow and the bright window in the reflections to one direction. Then:

- Put the key 40 to 60 degrees to one side and above, so one side is in shadow. A key next to the camera flattens the form.
- Leave the shadow side dark enough to have a shape. Lower `fill` before you raise the key.
- `bounce` is the light that comes back from the ground. Raise it until the shadow side shows its own color, and no further.
- Call `studio.contact()` when the object is in place, and again after it moves. It darkens the floor where the object touches it.
- The rim separates a dark object from a dark ground. On a pale ground, lower it.
- Take `warm`, `cool` and `room` from the palette, not from the defaults.

## Where to run it

Bevelled solids, lathes, tubes and sheets build fast enough in the page. A large `buildForm()` can take several seconds, so keep it off the visitor's main thread.

- **Best:** run it in Node as a build step, write the `packMesh()` output into `public/`, and `unpackMesh()` it in the page. It comes to about 17 bytes per vertex after gzip, so 30,000 vertices are near 500 KB.
- **When the form changes with the visitor's input:** run it in a worker at `detail` 50 to 70, and swap the geometry when it is ready.

## Faults and causes

| You see | Cause | Fix |
|---|---|---|
| A placeholder made of boxes | No medium parts, sharp edges | Plinth, rim, panel, recess; a bevel on every edge |
| Bands along a rounded edge | Flat normals from an extrusion | `smoothEdges`, then more segments |
| Streaks fanning over a flat panel | Its normals are averaged with the bevel | `smoothEdges` |
| Plastic | Even roughness, no grain | `unevenRoughness`, finer `grainSize`, then the low-light cell |
| Parts look pasted on | They touch without a joint | A collar, a lug, a seam, a slot or a blend |
| Black shadow side | No light from the ground | Raise `bounce`, then `fill` |
| Shadow like a cut-out | No darkening at the contact | `studio.contact()` once the object is in place |
| No sense of size | No scale cues | Screws, stitches, wall thickness at true size |
| A melted candle | One large `k` everywhere, or a machined thing built from melted volumes | Blend in groups, or change the construction |
| A balloon | No secondary masses, even radii | The medium parts, uneven radii |
| Teeth along a rim | A wall or a lip finer than the grid | Wall of 3 cells, softer `cut`, or a sheet |
| Gray metal | Nothing to reflect | A dark room with one bright window |
| Scales instead of fur or grass | Strands too thick for their length | Default `density`, or shorter `length` |
| Stripes like fabric | `band` without noise, or in world space | Noise in the coordinate, measured along the form |
| It floats | No contact | Sink it slightly into `ground`, darken the contact |

## Checks

- Does the construction match how the real thing is made?
- Does the clay view look like the subject, with no color at all?
- Does every edge catch light, and does every joint look intended?
- Are there three or four scale cues at true size?
- Does anything heavy run at build time or in a worker, not on the main thread?

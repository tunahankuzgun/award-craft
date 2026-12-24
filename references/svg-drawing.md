# Drawing in SVG

How to make an illustration that looks drawn, with `recipes/svg-kit.js`, or from a 3D form with `recipes/form-to-svg.js`. Read `references/asset-craft.md` first: it has the form brief, the passes and the bar. Pitfalls with `<use>` and clipping, and image sets, are in `references/illustration.md`.

## Write a program, not markup

Typing path data by hand leads back to circles and boxes. Write a small build script that calls the kit, writes the `.svg`, and stays in the project. Then a proportion is a number you can change, and a leaf is a function you can call forty times with a different seed.

## Draw it, or draw it from a form?

- **Draw it** in most cases: scenes, buildings, objects, tools, plants, maps, lettering, patterns, anything with one view.
- **Draw it from a form** when one soft-formed subject appears in several poses or angles, or also exists as a soft 3D object. `drawForm` solves the outline, the overlaps, the shadow shapes and the cast shadow from the volumes. A new pose is a few moved points, and it stays the same subject. Drawing each pose from scratch gives a different one each time.

With `drawForm`:

- List the parts back to front **for each view**. What is in front changes when the subject turns.
- Print `art.notes`. It says when the subject floats, or when a part or the shadow is cut by the frame.
- Finish by hand in `over`: a crease, a highlight, a stitch, an eyelid. That last tenth makes it a drawing.

## The style, in five decisions

Write these in DESIGN.md before the first drawing, and hold every drawing on the site to them:

1. **Line:** none, a drawn contour with thick and thin, or a monoline. If monoline, one width at display size.
2. **Tones:** how many steps from light to shadow (two or three), and hard or soft edges.
3. **Light:** one direction for all drawings.
4. **Texture:** none, grain, or strokes, and where it gathers.
5. **Detail:** the smallest mark at display size, in px. Nothing goes below it.

Choose them from the concept's material. A woodcut, a paper cut, a gouache, an enamel sign and a field-guide plate each answer all five differently. Don't settle for flat fills with no answer to 2 and 4.

## Order of work

1. **Big shapes in three grays.** Background, middle, front. If the subject doesn't separate in gray, no color will save it.
2. **Contours.** `contour` through 6 to 12 points on the bumps and hollows, with real corners marked `"sharp"`. A good contour alternates: a long quiet curve, then a short busy one. The two sides of a limb are never mirror images; the bulge on one side sits higher than on the other.
3. **Construction.** For straight-sided subjects (buildings, rooms, furniture, devices, packaging, diagrams), set one `viewpoint` for the drawing, then use `block` for solids, `face` to place things on a wall or a panel, and `poly` for the edges. Paint far to near. Above the eye level, paint from the top down, so a wall covers the underside of its roof. For bent forms, use `limb` with a radius at each point, and `joint` where rods or limbs hinge. A `limb` ends in a round cap: bury it inside the next form, or taper it.
4. **Shadow shapes** with `shape`: one light, a crescent of shade, clipped to the form. Then the shadow that one part casts on another, such as a roof on a wall.
5. **Markings** with `bands` or your own marks, clipped to the form and bowed around it.
6. **Texture** with `strokes`, following the form and gathered in the shadow. Leave the lit side quiet.
7. **Edges.** `brush` for the accents: a crease, a fold, a crack, a blade of grass across a step. `tuftEdge` where grass, thatch, feathers or a coat break the outline.
8. **The last three details,** which only this drawing has.

## Rules that separate drawn from generated

- **Lines have bodies.** Fill a `brush` path instead of stroking a line. Use a plain stroke only in a monoline style.
- **Overlap.** Something passes in front of something else in every drawing. Parts lined up side by side read as a diagram.
- **No tangents.** Two contours cross clearly or stay clearly apart. Touching reads as a mistake.
- **The light in the picture is the light on the forms.** A sun, a lamp or a window that shows must agree with the lit sides and with every shadow. A low sun behind the subject puts its front in shade. If they disagree, move the source or leave it out.
- **What turns a corner keeps its parts.** A cornice, a hem, a stripe or a rim carries on around the side with the same height and the same details, only darker.
- **Say what it is.** A shop, a tool or a vehicle needs the one detail that names its trade, readable at page size. An abstract emblem on a sign says nothing.
- **Shadows change hue.** `tone()` turns shadows cool and lights warm. Black at 20% opacity makes mud.
- **Each marking gets its own shade.** One shadow color over a red wall and a white window turns the window pink.
- **Vary what repeats.** Books, bricks, leaves and stripes differ in size, spacing, color and tilt, by a seed. Leave one gap and one odd one out.
- **Group the detail.** A third of the drawing holds most of it, near the focal point. The rest stays quiet.
- **Keep the perspective consistent.** Decide the eye level. Every top surface below it shows, and none above it.
- **Joints and ends are drawn.** A pole goes into a base, a strap into a buckle, a neck into shoulders. Lines and limbs end in something: a foot, a cap, a point.
- **Everything rests.** Contact shadows under feet and furniture, weight on the bent leg.
- **Grain once, faintly.** `grain` on the whole group, at an amount you only notice when it is gone. It is a live filter, so never put it on something that moves.

## Objects and buildings

- Draw recesses and overhangs with the `out` value of `face`: a window set back 0.15 shows its reveal, an awning casts a shadow. Put everything behind an opening inside `through`, or it slides out past the frame.
- Show the thickness: the reveal of a window, the edge of a table top, the lip of a cup. A shape without an edge is a sticker.
- Ellipses of cups, wheels and lamps follow the eye level: flat near it, rounder further away, and never pointed at the ends.
- Lines that should be straight stay slightly imperfect in a hand-drawn style, and exactly straight in a technical one. Decide which.
- Leave out most of the bricks, planks and windows. Draw a few near the light edge and let the rest be implied.

## Faces, hands and feet

- Put the face on the turn of the head. In three quarters, the far eye is narrower, nearer the edge, and partly hidden by the bridge of the nose.
- Eyes sit in the form: an upper lid that overlaps the iris, a darker line above than below, one highlight on the light side. A full round iris with a ring around it stares.
- Hands: a wrist narrower than the palm, fingers grouped and of different lengths, the thumb on the correct side. Decide left or right, palm or back, before you draw. When a hand isn't needed, put it in a pocket or behind something.
- Paws and hooves are planted: flat underneath, with toes as short grooves, not separate balls.

## Icons and small marks

- Draw at the size it is shown, on whole or half pixels, with one stroke width and one corner radius.
- Take one feature from the subject, not the whole subject. A favicon of a lighthouse is its lantern room, not the whole tower.
- Check at 16 and 32 px on light and dark tabs. Remove until it reads.

## File rules

- One `viewBox`, and no fixed `width` on inlined art. Use one short id prefix per drawing, or two drawings on a page will steal each other's clips.
- 10 to 60 KB is normal for a rich drawing before compression. Above 150 KB, raise the `fit` tolerance or cut the texture.
- Name the groups you want to animate (`mill-sails`), and keep each joint inside its parent.
- Put `role="img"` and a label on meaningful drawings, and `aria-hidden` on decoration. The `svg` helper does this from `title`.

## Faults and causes

| You see | Cause | Fix |
|---|---|---|
| Clip art | Ellipses and boxes, symmetrical | `contour` and `limb`, a gesture, an overlap |
| A sticker with stripes on top | Even strokes across the form | `bands`, clipped, bowed, tapered |
| A paper doll | No shadow shapes | `shape`, with a depth of about a fifth of the form |
| A flat, pale picture | All values close together | Check in gray; make one thing clearly darkest |
| Mechanical rows | Same spacing, same size | Seeded variation, one gap |
| Dirty color | Black or white mixed in | `tone()` |
| Sand all over the picture | Grain too strong | Halve `amount`, look at page size |
| A different character in each pose | Each pose drawn from scratch | One form, several poses |

## Checks

- Is the generator script in the project, with its seed?
- Are the five style decisions written, and does every drawing follow them?
- Does it still read in gray, blurred, and at 64 px?
- Did you zoom on the face, each hand or foot, and every overlap?
- Would a stranger say all the site's drawings came from one hand?

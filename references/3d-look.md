# 3D look development

`references/3d.md` decides whether a scene earns its place and how to keep it safe: budget, fallback, loading, accessibility. This file decides how the scene looks. Read both when a page has 3D.

## Order of work

Work in layers, and fix each problem in the layer that causes it.

1. **Shape.** Build the silhouette. Render a gray "clay" pass: one matte material, key light only. If the form doesn't read in clay, nothing later will save it. For an object made in code, `scripts/asset-sheet.mjs` renders this pass and the low-light one for you.
2. **Light.** Add fill, rim and environment.
3. **Materials.** Color, roughness, metalness, normal detail.
4. **Post.** Only what the look needs, and only now.
5. **Check.** Capture and compare against the visual contract.

- Never fix lighting with grading or bloom. A flat scene with bloom is a flat, glowing scene.
- The scene must read with all post-processing off. If it falls apart, the problem is in light or material.
- Write the key-light direction in one place in code, as one vector. The sun, the shadow, the shafts, and the environment's bright patch all read it.

## The visual contract

Adjectives ("moody", "premium") can't be checked. Before lighting, write 3 to 6 observable statements in DESIGN.md that a screenshot can confirm or refute. Write your own, in this form:

- "With bloom off, the rim separates the object from the ground."
- "The signal color on the object is within a just-noticeable difference of the token."
- "The darkest shadow still shows texture."
- "The highlight on the hero surface is a reflection of one visible shape, not an even sheen."

Add a camera envelope: the closest view, the design view, the farthest view, and the smallest window size. Every statement must hold across the envelope. The critique loop checks them, with post off first, then on (`references/critique.md`).

## Color pipeline

**One tone curve, applied once.** Choose the curve with `renderer.toneMapping` in every case. Without post-processing, the renderer applies it. With an `EffectComposer`, the renderer does not apply it to the composer's render targets: the final `OutputPass` reads `renderer.toneMapping` and applies it once, at the end. Never add a second curve in another pass or a custom shader. Two curves crush contrast and wash color.

Choose the curve from the job:

| Curve | Use when | Cost |
|---|---|---|
| `NeutralToneMapping` | Brand colors must match DOM tokens. | Less drama in highlights. |
| `AgXToneMapping` | Bright, high-dynamic-range light: sun, lamps, glints. | Desaturates bright highlights. |
| `ACESFilmicToneMapping` | You want punchy contrast. | Shifts hue and saturation, so brand colors drift. |
| None | Flat, unlit, brand-critical surfaces, and image planes that match a DOM `<img>`. | No highlight rolloff. |

- For a single material, `toneMapped = false` takes it out of the curve.
- React Three Fiber turns ACES on by default. Set it on purpose: `flat` turns tone mapping off, or pass the curve you chose.
- Set exposure (`toneMappingExposure`) by anchoring a mid-gray surface to a mid value on screen. Don't raise lights to brighten the frame: it changes shadows, speculars and bloom along with it.
- Glows, shafts and bloom add up in linear HDR, before tone mapping. A glow that looks right on black can blow out on a lit surface. Judge it in context.
- Color textures (albedo, emissive) are `SRGBColorSpace`. Data maps (normal, roughness, metalness, AO) stay `NoColorSpace`. The glTF loader sets both for you. A hand-loaded texture with the wrong space looks too bright or too dark, never "slightly off".
- Dark gradients band in 8-bit output. Add a small dither in the final shader, or reuse the page's grain (`recipes/grain.css`).

**CSS tokens to three.js.** The skill's tokens are OKLCH, and three's `Color` does not parse `oklch()`. Let the browser convert: set the token as a 2D canvas `fillStyle`, fill one pixel, read it back with `getImageData`, and pass the sRGB bytes to `Color.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace)`. `recipes/token-color.js` does this. Leave out the color space argument and three takes the numbers as linear, so the color comes out too light.

```js
import { Color, SRGBColorSpace } from "three";
import { tokenColor } from "./recipes/token-color.js";

const { r, g, b } = tokenColor("--color-signal");
material.color = new Color().setRGB(r, g, b, SRGBColorSpace);
```

- A token outside the sRGB gamut is clipped by the canvas. Pick 3D brand colors inside sRGB, or the object drifts from the DOM.
- Lighting changes the color you see. The test is the contract line: sample the lit, tone-mapped pixel from a screenshot and compare it to the token.

## Light

One light story: one key direction drives everything bright.

- **One key.** The same direction drives the sun or window, the cast shadow, any shafts, and the bright patch in the environment. A reflection of a light that isn't in the scene reads as fake.
- **Fill is a share of the key.** Start at 10 to 35% and tune by eye. If you raise fill to see the dark side, move the key instead. A bright dark side flattens the form.
- **Rim.** A light from behind separates the silhouette from the ground. Tint it from the palette, not white.
- **Environment is fill and reflection.** It is not a second sun. Don't show it as the background unless the concept wants it (`scene.background` stays separate from `scene.environment`).
- **Too much ambient fills every pore.** Material detail goes flat. Lower ambient before touching anything else.
- **No light from below** unless something in the scene motivates it, such as a lamp or a screen.
- **Units are physical.** Point and spot lights fall off with distance squared, so an intensity of 1 often gives a black scene. Useful values are far higher. Directional lights don't fall off.
- **Emissive surfaces don't light neighbors.** A glowing sign leaves the wall beside it dark. Fake the spill with a gradient plane, a baked map, or one small light.
- **Keep a brightness order.** The sun is brightest, then practical lamps, then signs and screens. When a screen outshines the sun, the scene reads wrong.

## Materials

- **Constant roughness reads as computer graphics.** Vary it, and drive the variation from the same causes as the color: wear, pores, smears, edges.
- **One set of causes, many channels.** Derive color, roughness and normal from the same masks. Independent noise per channel looks like soup. `recipes/surface.js` does this from the occlusion, thickness and curvature that `recipes/forms.js` bakes.
- **Metal needs a metal setup.** Set `metalness` to 1. The base color is the tint of the reflection.
- **Metal looks like gray plastic: its environment is too even.** Give it a dark environment with a few bright, hard-edged shapes, for example a generated room with emissive panels (`RoomEnvironment` or your own). Place one so the hero surface reflects it. Contrast in the reflection sells metal, not brightness.
- **Non-metals have `metalness` 0.** Wood, stone, cloth, paper, plastic and skin never get metalness for shine. Lower roughness for shine.
- **Avoid pure black and pure white base colors.** Real surfaces rarely reflect 0% or 100%. Start near 5% and 90% albedo.
- **Bevel or round every edge that should catch light.** A sharp 90° edge gets no highlight, so the object looks cut from paper.
- **Ground every object.** Add a contact shadow or baked darkening where it touches the surface. A floating object reads as pasted on.
- **A gap between an object and its shadow** comes from too much `normalBias`. Lower it and raise the shadow map size or tighten the shadow camera instead.

## Shadows

For a bounded web scene, use one shadow map and fit its camera tightly to the casters.

- Start `bias` at 0. For acne, raise `normalBias` first, in small steps, and stop when the acne is gone. Too much opens a gap between the object and its shadow.
- A static scene renders its shadow once: set `renderer.shadowMap.autoUpdate = false`, and set `needsUpdate = true` when something changes. This suits render-on-demand.
- A soft blob or a baked contact shadow is often enough, and much cheaper.
- To tell a shadow bug from a material bug, put a plain matte test plane under the object. If the plane looks right, the problem is the material.
- `PCFSoftShadowMap` is gone. Setting it logs a warning and falls back to `PCFShadowMap`. Soften with `shadow.radius` and map size instead, and check on a real device.

## Post-processing restraint

- Every effect is at least one full-screen pass, paid at the capped pixel ratio. Budget them like geometry, and write the passes and their cost in DESIGN.md.
- Effects run in linear HDR, then one output pass. Don't tone map before an effect.
- Bloom is glare around the brightest things. Set its threshold above the brightest non-emissive white. If a lit wall blooms, the threshold is too low. Never let bloom give a shape its form.
- Depth of field: a pre-blurred background layer or a DOM layer is often cheaper and calmer than a real pass.
- No glitch, strobe or flicker passes. They break the flashing rule (three per second at most).
- Reduced motion: no animated grain, no shimmering post. Render the still version.

## Camera and lens

- **Choose the lens from the concept.** Wide lenses exaggerate depth and distort near objects. Long lenses flatten and calm. A focal length around 35 to 55 mm (full-frame equivalent) reads as natural.
- **three's `fov` is vertical.** In a portrait window the same vertical FOV shows far less width, so the subject gets cropped on phones. Keep the subject's required width in view: compute the vertical FOV from a target horizontal FOV and the aspect, `vFov = 2 * atan(tan(hFov / 2) / aspect)`, or move the camera back.
- **Change the FOV rarely, and on purpose.** To get closer, move the camera (dolly) instead of zooming, unless the zoom is the point. A FOV change in the middle of a move bends the room. Between chapters, change the FOV only where the shot needs it, and not while position and gaze change too. A wider FOV for portrait windows is a deliberate change.
- **Write lenses as vertical FOV in degrees** in DESIGN.md. A focal length in mm is valid for one window shape only: `camera.setFocalLength(mm)` derives the FOV from the film height, which depends on the aspect, so the same mm gives a different FOV on a portrait phone. If you label lenses in mm, say they are for landscape.
- **Stay inside the envelope.** Never put the camera below the ground, or inside a wall or the object.
- **Depth-of-field focus is distance along the view direction**, not straight-line distance to the object. An object off to the side reads as out of focus when you measure the wrong one.

## Stable frames

- **Fine detail shimmers when it gets smaller than a pixel.** Fade high-frequency shader detail by its screen-space size (`fwidth`). Use mipmaps and anisotropic filtering on textures. Turn on `antialias: true` when you create the renderer: it is off by default. With post-processing, the canvas MSAA doesn't reach the composer's render targets, so give the composer's target `samples` or add an SMAA pass.
- **Shiny bumpy surfaces sparkle.** Raise roughness where normals vary within a pixel.
- **Thin lines and tiny lights flicker while scrolling.** Give them a minimum size in pixels, and dim them instead of shrinking them further.
- **A damped camera or value never quite arrives, so the scene never rests.** Snap to the target once the remaining distance is below a small threshold, so on-demand rendering stops. See "Rendering budget" in `references/3d.md` for the scene-rests check.

```js
const d = target - value;
value = Math.abs(d) < 1e-3 ? target : damp(value, target, lambda, dt); // from recipes/damp.js
```

- **Loops need whole cycles.** Make every oscillation a whole number of cycles per loop period, so the seam doesn't jump.

## Warm-up

- Compile programs during the loader with `await renderer.compileAsync(scene, camera)`. Then render each lighting state once, so the first frame of a beat doesn't hitch.
- Don't toggle properties that recompile shaders in the middle of the story: `transparent`, `side`, adding or removing a map, or the number of lights. Change intensities and uniforms instead. A light that is "off" keeps `intensity = 0`, it isn't removed.
- `onBeforeCompile` variants need `customProgramCacheKey()`, or equal-looking materials share one wrong program.

## Fake it on a phone

| Look wanted | Cheap version |
|---|---|
| Soft bounce light | Baked lightmap or baked AO |
| Accurate reflections | Prefiltered environment, or a matcap |
| Volumetric light | Additive gradient planes, gated by reduced motion if animated |
| Screen-space AO | Baked AO, or contact shadows |
| Real-time soft shadows | A shadow rendered once, or a blob |
| Depth of field | Pre-blurred layers |
| Many objects | Instancing |

Write what you fake, and how, in DESIGN.md. A faked effect that is stated can be replaced when the budget allows.

## Checks

- Does the scene read with all post-processing off?
- Is each visual-contract statement confirmed in a screenshot, across the camera envelope?
- Is the tone curve applied exactly once (by the renderer, or by the final `OutputPass` with a composer), and is it chosen for the job?
- Does a brand color on the object match its DOM token in a screenshot, within a just-noticeable difference?
- Does one key direction drive the light, the shadow, and the bright patch in the environment?
- Does the hero metal reflect a hard-edged shape, rather than an even gray?
- Does every object touch the ground with a contact shadow?
- Does the subject stay in view on a portrait phone?
- Does the scene stop drawing once the camera settles?
- Are shaders compiled before the scene is revealed, with no first-frame hitch?
- Is every effect in post worth its full-screen pass?

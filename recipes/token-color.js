/*
 * token-color.js: read a CSS color token as plain sRGB numbers, for WebGL.
 *
 * Job in a design: keep brand colors on 3D surfaces equal to the DOM tokens.
 * three's Color parses hex and named colors, but not oklch(), and the tokens in
 * this skill are OKLCH. The browser can convert any CSS color it understands:
 * the token is set as a 2D canvas fillStyle, one pixel is filled, and the sRGB
 * bytes are read back. Out-of-gamut values are clipped to sRGB by the canvas.
 *
 * Usage (the recipe imports nothing, so it stays tiny):
 *   import { Color, SRGBColorSpace } from "three";
 *   const { r, g, b } = tokenColor("--color-signal");
 *   const signal = new Color().setRGB(r, g, b, SRGBColorSpace);
 * The color space argument matters. Without it, three takes the numbers as
 * linear and the color comes out too bright.
 * Call it again after a theme change, and after the stylesheet has loaded.
 *
 * Errors: it throws when the value is empty, when CSS.supports("color", value)
 * says the browser does not understand it, or when the color is translucent.
 * three's Color has no alpha, so a translucent token would silently lose its
 * transparency. Use opaque tokens for 3D, and set material opacity separately.
 * Catch the error to fall back to a hard-coded color if the token may be missing.
 *
 * Adapt: pick 3D brand colors that sit inside sRGB. A token outside that gamut
 * is clipped here, so the 3D surface drifts from the DOM, which a wide-gamut
 * screen shows. Lighting and tone mapping shift colors further: see
 * `references/3d-look.md`, "Color pipeline".
 *
 * Accessibility: pure color math, no motion. It does not replace contrast
 * checks on text. Text over a canvas keeps its own contrast rules.
 *
 * DESIGN.md tokens: any color token from section 8, such as --color-signal or
 * --color-ground. Pass the custom property name, or any CSS color string.
 */

let ctx = null;

function getContext() {
  if (!ctx) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    // The pixel is read back right away, so ask for a CPU-readable canvas.
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  }
  return ctx;
}

/**
 * Returns { r, g, b } in 0..1 sRGB for a custom property (such as
 * "--color-signal") or for a CSS color string (such as "oklch(70% 0.15 40)").
 * The custom property is read from `element`, so a themed subtree works.
 */
export function tokenColor(name, element = document.documentElement) {
  const raw = name.trim().startsWith("--")
    ? getComputedStyle(element).getPropertyValue(name).trim()
    : name.trim();
  if (!raw) throw new Error(`[token-color] ${name} is empty`);
  if (!CSS.supports("color", raw)) throw new Error(`[token-color] ${name} is not a color: ${raw}`);

  const c = getContext();
  c.clearRect(0, 0, 1, 1);
  c.fillStyle = raw;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
  if (a !== 255) throw new Error(`[token-color] ${name} is not opaque`);
  return { r: r / 255, g: g / 255, b: b / 255 };
}

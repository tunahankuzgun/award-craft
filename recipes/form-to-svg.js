/*
 * form-to-svg.js: draw a 3D form from forms.js as clean SVG art. The form is solved in 3D, the result is flat vector.
 *
 * Job in a design: a subject that is hard to draw from memory, one that appears in several
 * poses or angles, or the flat twin of a 3D object: its fallback, its favicon, its 404
 * drawing. The outline, the shadow shapes and the markings are all taken from the same
 * volumes, so foreshortening, overlaps and light are right in every pose, and
 * every drawing of the set is the same subject.
 *
 *   import { drawForm } from "./form-to-svg.js";
 *   const art = drawForm({
 *     id: "jug", box: [480, 360], view: { turn: 0.5, tilt: 0.12, center: [0, 0.8, 0], height: 2 },
 *     light: [-0.6, 0.8, 0.5], ground: 0,
 *     parts: [ // back to front
 *       { name: "handle", field: handle, fill: "#b8763f" },
 *       { name: "body", field: body, fill: "#b8763f", marks: [{ fill: "#f0dcc0", at: (p) => glaze(p) }] },
 *       { name: "knob", field: knob, fill: "#1d1310" },
 *     ],
 *     over: ({ project }) => `<path d="…" />`,   // hand-drawn lines on top
 *   });
 *   writeFileSync("jug.svg", art.svg);
 *
 * Each part is one group with its name in the id, so it can be moved or hidden on the page.
 * art.parts[name].loops are dense outlines, for outline() or tuftEdge() from svg-kit.js.
 * art.notes lists what went wrong: a subject that floats, or a form or shadow cut by the frame. Print it.
 *
 * Adapt: tones decide the style. One hard tone is cut paper, two or three are a printed
 * poster, soft: 2 is airbrush, and line adds a drawn contour. Choose one set in DESIGN.md and use
 * it for the whole site. Finish by hand: the last tenth, such as a crease, a chip or a
 * highlight, is what makes it a drawing.
 *
 * Runs in Node, at build time: 1 to 4 s for a drawing at the default 260 samples. Ship the .svg.
 * Fields come from forms.js. No packages. Reduced motion: nothing moves.
 */
import { fit, isolines, outline, tone, svg as wrap } from "./svg-kit.js";

const { min, max, abs, sqrt, sin, cos, round, floor, ceil } = Math;
const len = (a, b, c) => sqrt(a * a + b * b + c * c);
const unit = (v) => { const l = len(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Two shadows and a light: a good printed look. below: darker than this level. above: lighter than it. Levels are 0 dark to 1 lit. */
export const TONES = [
  { below: 0.46, shade: -0.45, opacity: 0.5 },
  { below: 0.2, shade: -0.75, opacity: 0.45 },
  { above: 0.86, shade: 0.5, opacity: 0.45 },
];

/**
 *   box      [width, height] of the drawing, in SVG units
 *   view     turn and tilt in radians (turn 0 faces +z, positive turns the camera to the subject's left),
 *            center, height: how many object units the box shows from top to bottom
 *   light    direction toward the light, in object space
 *   ground   floor height, for a cast shadow with the real shape; shadow: its colour
 *   parts    back to front: { name, field, fill, marks, tones, line }
 *     marks  [{ fill, at: (p) => 0..1 }], edges where at crosses 0.5; p has x, y, z, nx, ny, nz
 *     line   { color, thin, thick } for a drawn contour
 *   samples  rays across the longer side of the box
 */
export function drawForm({ id = "art", title = "", box = [480, 360], view = {}, light = [-0.6, 0.8, 0.5], ground = null, shadow = "#3a2c2a", shadowOpacity = 0.28,
  parts, tones = TONES, line = null, soft = 0, samples = 260, under = "", over = "" }) {
  const { turn = 0.5, tilt = 0.12, center = [0, 0.5, 0], height = 2 } = view;
  const back = [sin(turn) * cos(tilt), sin(tilt), cos(turn) * cos(tilt)]; // toward the camera
  const right = unit(cross([0, 1, 0], back)), up = cross(back, right), L = unit(light);
  const u = height / box[1]; // object units in one SVG unit
  const cell = max(...box) / samples, w = ceil(box[0] / cell) + 1, h = ceil(box[1] / cell) + 1, px = cell * u;
  const reach = max(height, height * (box[0] / box[1])) * 1.6;
  const origin = (i, j) => { const a = (i * cell - box[0] / 2) * u, b = (box[1] / 2 - j * cell) * u; return [0, 1, 2].map((k) => center[k] + right[k] * a + up[k] * b + back[k] * reach); };
  const project = ([x, y, z]) => { const d = [x - center[0], y - center[1], z - center[2]]; return [box[0] / 2 + (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / u, box[1] / 2 - (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / u]; };
  const everything = (x, y, z) => { let d = Infinity; for (const p of parts) d = min(d, p.field(x, y, z)); return d; };

  const path = (grid, level, tolerance = 0.3) => isolines(grid, w, h, level).filter((l) => l.length > 7)
    .map((l) => l.map(([x, y]) => [x * cell, y * cell])).map((l) => fit(l, { closed: true, tolerance, corner: 42 })).join("");

  // Values are known only on the form. Carry the nearest one outward, so a shape runs on past the outline and is clipped by it,
  // instead of tracing the edge a second time.
  function spread(v, hit) {
    const known = Uint8Array.from(hit), queue = [];
    for (let c = 0; c < v.length; c++) if (known[c]) queue.push(c);
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], i = c % w, j = (c - i) / w;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = i + a, y = j + b, k = x + y * w;
        if (x < 0 || y < 0 || x >= w || y >= h || known[k]) continue;
        known[k] = 1; v[k] = v[c]; queue.push(k);
      }
    }
    return v;
  }
  // Smoothing makes one calm shape out of many small ones.
  function calm(v, passes) {
    for (let n = 0; n < passes; n++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const s = v.slice();
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const c = i + j * w, a = i >= dx && j >= dy ? s[c - dx - dy * w] : s[c], b = i + dx < w && j + dy < h ? s[c + dx + dy * w] : s[c];
        v[c] = (a + 2 * s[c] + b) / 4;
      }
    }
    return v;
  }

  const out = {}, defs = [], notes = [];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let body = "", lowest = Infinity;
  const touches = (test) => { for (let i = 0; i < w; i++) if (test(i) || test(i + (h - 1) * w)) return true; for (let j = 0; j < h; j++) if (test(j * w) || test(w - 1 + j * w)) return true; return false; };
  for (const part of parts) {
    const { name, field, fill, marks = [] } = part;
    const edge = new Float32Array(w * h).fill(-1e3), hit = new Uint8Array(w * h), lit = new Float32Array(w * h), levels = marks.map(() => new Float32Array(w * h));
    const e = px * 0.7;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = origin(i, j), c = i + j * w;
      let t = 0, near = Infinity, d = 0;
      for (let s = 0; s < 160 && t < reach * 2; s++) {
        d = field(o[0] - back[0] * t, o[1] - back[1] * t, o[2] - back[2] * t);
        near = min(near, d);
        if (d < px * 0.02) break;
        t += max(d * 0.85, px * 0.05);
      }
      if (d >= px * 0.02) { edge[c] = -near / px; continue; }
      // Inside: how deep does this ray go? That gives the outline a true sub-sample position.
      let deep = 0;
      for (let s = 0, q = t; s < 24 && deep < 3; s++) { q += px * 0.5; const v = -field(o[0] - back[0] * q, o[1] - back[1] * q, o[2] - back[2] * q) / px; if (v < deep - 0.5) break; deep = max(deep, v); }
      edge[c] = max(deep, 0.01); hit[c] = 1;
      const x = o[0] - back[0] * t, y = o[1] - back[1] * t, z = o[2] - back[2] * t;
      lowest = min(lowest, y);
      for (let k = 0, q = [x, y, z]; k < 3; k++) { lo[k] = min(lo[k], q[k]); hi[k] = max(hi[k], q[k]); }
      const n = unit([field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]);
      // Light: how far the surface turns from the key, then what other forms block, then the creases.
      let v = 0.5 + 0.5 * (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      let open = 1;
      for (let s = 0, q = px * 5; s < 18 && q < height; s++) { const g = everything(x + n[0] * px * 2 + L[0] * q, y + n[1] * px * 2 + L[1] * q, z + n[2] * px * 2 + L[2] * q); open = min(open, 0.5 + (4 * g) / q); if (open <= 0) break; q += max(g, px * 3); }
      let shut = 0;
      for (const s of [4, 10, 20]) { const q = px * s; shut += max(0, 1 - everything(x + n[0] * q, y + n[1] * q, z + n[2] * q) / q) / 3; }
      v = min(v, v * (0.45 + 0.55 * max(0, min(1, open)))) - shut * 0.35;
      lit[c] = v;
      marks.forEach((m, k) => (levels[k][c] = m.at({ x, y, z, nx: n[0], ny: n[1], nz: n[2] })));
    }
    const loops = isolines(edge, w, h, 0).filter((l) => l.length > 7).map((l) => l.map(([x, y]) => [x * cell, y * cell]));
    const d = loops.map((l) => fit(l, { closed: true, tolerance: 0.22, corner: 42 })).join("");
    out[name] = { d, loops };
    if (!d) { notes.push(`${name}: nothing of it is in view`); continue; }
    if (touches((c) => hit[c])) notes.push(`${name}: cut by the frame. Raise view.height or move view.center`);
    const key = `${id}-${name}`.replace(/[^\w-]+/g, "-");
    spread(lit, hit); calm(lit, 4);
    // The shadow shapes are drawn once and used again inside each marking, in that marking's own shade:
    // one shadow colour over everything turns white marks pink and black marks brown.
    const shades = (part.tones ?? tones).map((s, k) => {
      const p = s.below !== undefined ? path(lit.map((v) => -v), -s.below, 0.4) : path(lit, s.above, 0.4);
      if (p) defs.push(`<path id="${key}-t${k}" d="${p}"/>`);
      return p && ((color) => `<use href="#${key}-t${k}" fill="${s.fill ?? tone(color, s.shade)}" fill-opacity="${s.opacity}"/>`);
    }).filter(Boolean);
    const shaded = (color) => { const m = shades.map((s) => s(color)).join(""); return soft && m ? `<g filter="url(#${id}-soft)">${m}</g>` : m; };
    let inner = shaded(fill);
    marks.forEach((m, k) => {
      const p = path(calm(spread(levels[k], hit), 1), 0.5);
      if (!p) return;
      defs.push(`<clipPath id="${key}-m${k}"><path d="${p}"/></clipPath>`);
      inner += `<g clip-path="url(#${key}-m${k})"><use href="#${key}-d" fill="${m.fill}"/>${shaded(m.fill)}</g>`;
    });
    defs.push(`<clipPath id="${key}-c"><path id="${key}-d" d="${d}"/></clipPath>`);
    const ln = part.line === undefined ? line : part.line;
    const l2 = [L[0] * right[0] + L[1] * right[1] + L[2] * right[2], -(L[0] * up[0] + L[1] * up[1] + L[2] * up[2])];
    const contour = ln ? `<path d="${loops.map((l) => outline(l, { thin: ln.thin, thick: ln.thick, light: l2 })).join("")}" fill="${ln.color}" fill-rule="evenodd"/>` : "";
    body += `<g id="${key}"><use href="#${key}-d" fill="${fill}"/><g clip-path="url(#${key}-c)">${inner}</g>${contour}</g>`;
  }
  if (soft) defs.push(`<filter id="${id}-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${soft}"/></filter>`);

  // The cast shadow: which floor points cannot see the light?
  let floorShade = "";
  if (ground !== null && lowest - ground > height * 0.012) notes.push(`the subject floats ${(lowest - ground).toFixed(3)} above the ground. Lower the feet until they sink a little below it`);
  if (ground !== null && back[1] <= 0.02) notes.push("no cast shadow: the camera is level with the floor. Give view.tilt 0.05 or more");
  if (ground !== null && back[1] > 0.02 && L[1] > 0.05 && lowest < Infinity) {
    // Solved flat on the floor and then projected: from a low camera, a thin leg's shadow falls between two screen samples.
    const throwX = -L[0] / L[1] * (hi[1] - ground), throwZ = -L[2] / L[1] * (hi[1] - ground), pad = height * 0.06;
    const x0 = lo[0] + min(0, throwX) - pad, x1 = hi[0] + max(0, throwX) + pad, z0 = lo[2] + min(0, throwZ) - pad, z1 = hi[2] + max(0, throwZ) + pad;
    const step = max(x1 - x0, z1 - z0) / 240, m = ceil((x1 - x0) / step) + 1, n = ceil((z1 - z0) / step) + 1, g = new Float32Array(m * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      let open = 1;
      for (let s = 0, q = step * 0.5; s < 60 && ground + L[1] * q < hi[1] + pad; s++) { const v = everything(x + L[0] * q, ground + L[1] * q, z + L[2] * q); open = min(open, v / step); if (open < -1) break; q += max(v * 0.9, step * 0.6); }
      g[i + j * m] = -open;
    }
    const loops = isolines(g, m, n, 0).filter((l) => l.length > 7).map((l) => l.map(([i, j]) => project([x0 + i * step, ground, z0 + j * step])));
    if (loops.some((l) => l.some(([x, y]) => x < 0 || y < 0 || x > box[0] || y > box[1]))) notes.push("the cast shadow is cut by the frame. Raise view.height, move view.center, or raise the light");
    const p = loops.map((l) => fit(l, { closed: true, tolerance: 0.4, corner: 42 })).join("");
    if (p) floorShade = `<path id="${id}-shadow" d="${p}" fill="${shadow}" fill-opacity="${shadowOpacity}"/>`;
  }
  const extra = (v) => (typeof v === "function" ? v({ project, parts: out, unit: 1 / u }) : v);
  return { svg: wrap({ box: [0, 0, ...box], title, defs: defs.join(""), body: extra(under) + floorShade + body + extra(over) }), parts: out, project, notes };
}

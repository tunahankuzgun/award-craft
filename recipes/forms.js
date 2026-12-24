/*
 * forms.js: model a solid from code, with no model file, no image and no packages.
 *
 * Job in a design: an object whose parts flow into each other: cast, carved, thrown,
 * grown or worn soft. A stone, a handle, a loaf, a vessel, a fruit, a figure. It is one
 * construction among several; references/modeling.md helps you choose. Stacked spheres, cones and lathes show their seams. Here the parts are
 * volumes that melt together (signed distance fields), and one continuous skin is
 * pulled over the result. The skin comes with what a flat material lacks:
 * baked occlusion, thickness, curvature, and markings painted in the surface.
 *
 * Not for: flat-sided or machined objects (use rounded boxes, ExtrudeGeometry with a
 * bevel, LatheGeometry), or anything thinner than three cells of the grid: use sheet() below
 * for paper, cloth, a sail, a leaf or a petal, and tubes for wires.
 *
 * Read references/modeling.md first. It has the order of work and the numbers.
 *
 *   import { blend, ellipsoid, spine, mirror, buildForm, toGeometry } from "./forms.js";
 *   const body = ellipsoid([0, 0.5, 0], [0.5, 0.42, 0.5]);
 *   const handles = mirror(spine([[0.4, 0.75, 0], [0.75, 0.65, 0], [0.42, 0.3, 0]], [0.07, 0.05, 0.08]));
 *   const field = blend(0.08, body, handles);
 *   const mesh = buildForm(field, { bounds: [[-1, 0, -1], [1, 1.2, 1]], detail: 110, ground: 0,
 *     paint: (p) => mixColor(GLAZE, IRON, band(p.z * 3 + noise(p.x * 4, p.y * 4, p.z * 4) * 0.4, 0.35)) });
 *   const geometry = toGeometry(THREE, mesh);
 *
 * A field is a function (x, y, z) => distance: negative inside, positive outside.
 * You can write your own, as long as it grows at about 1 per unit.
 *
 * Runs in the browser and in Node. Time grows with detail squared: about 0.3 to 1.5 s
 * at detail 110. In a page, run it in a worker or behind the loader, or run it at
 * build time in Node and ship packMesh() output (about 17 bytes a vertex after gzip).
 *
 * Reduced motion: nothing here moves. Animate the result under motion-preference.js.
 * DESIGN.md tokens: pass palette colours in; do not type new ones into the form.
 */

const { min, max, abs, sin, cos, floor, ceil, round, sqrt } = Math;
const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is many times slower

// ---- small maths, also useful inside paint() ------------------------------

export const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function hash3(ix, iy, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(iz, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** Smooth noise, -1 to 1. Multiply the inputs to set its size: noise(x * 4, ...) has features about 0.25 wide. */
export function noise(x, y, z = 0) {
  const ix = floor(x), iy = floor(y), iz = floor(z);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = f(x - ix), v = f(y - iy), w = f(z - iz);
  const at = (a, b, c) => hash3(ix + a, iy + b, iz + c);
  return 2 * mix(
    mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
    mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w) - 1;
}
/** Three sizes of noise together, -1 to 1. */
export const fbm = (x, y, z = 0) =>
  (noise(x, y, z) + 0.5 * noise(x * 2.1 + 7, y * 2.1, z * 2.1) + 0.25 * noise(x * 4.3, y * 4.3 + 3, z * 4.3)) / 1.75;

// ---- volumes ---------------------------------------------------------------

export const sphere = ([cx, cy, cz], r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;

export function ellipsoid([cx, cy, cz], [rx, ry, rz]) {
  const inner = -min(rx, ry, rz);
  return (x, y, z) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
    const k0 = hypot(px, py, pz), k1 = hypot(px / rx, py / ry, pz / rz);
    return k1 < 1e-9 ? inner : (k0 * (k0 - 1)) / k1;
  };
}

/** A straight limb from a to b with its own radius at each end. */
export function capsule(a, b, ra, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const inv = 1 / (bx * bx + by * by + bz * bz || 1);
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) * inv);
    return hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
}

/** Points on a smooth curve through the given points. Also bends the extra numbers (radii) you append to each point. */
export function curve(points, perSpan = 6) {
  const out = [], n = points.length;
  const at = (i) => points[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < perSpan; s++) {
      const t = s / perSpan, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, k) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push([...points[n - 1]]);
  return out;
}

/** A bent limb: a curve through points, with a radius at each point. Necks, tails, legs, stems, handles. */
export function spine(points, radii) {
  if (Array.isArray(radii) && radii.length !== points.length) throw new Error(`spine() needs one radius per point: ${points.length} points, ${radii.length} radii`);
  const P = points.map((p, i) => [...p, max(1e-4, Array.isArray(radii) ? radii[i] : radii)]);
  const n = P.length, pts = curve(P, 5), last = pts.length - 1;
  // Each span as a cubic, so the skin follows the curve itself and shows no rings at the joints.
  const cubic = P.slice(0, -1).map((p1, i) => {
    const p0 = P[max(0, i - 1)], p2 = P[i + 1], p3 = P[min(n - 1, i + 2)];
    return p1.map((v, k) => [v, 0.5 * (p2[k] - p0[k]), p0[k] - 2.5 * v + 2 * p2[k] - 0.5 * p3[k], 0.5 * (3 * v - p0[k] - 3 * p2[k] + p3[k])]);
  });
  // A ball round the whole limb: from far away its distance is near enough, and much cheaper.
  const mid = [0, 1, 2].map((k) => (min(...pts.map((p) => p[k])) + max(...pts.map((p) => p[k]))) / 2);
  const ball = max(...pts.map((p) => hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + p[3]));
  return (x, y, z) => {
    const away = hypot(x - mid[0], y - mid[1], z - mid[2]) - ball;
    if (away > ball) return away;
    let best = Infinity, u = 0;
    for (let i = 0; i < last; i++) {
      const a = pts[i], b = pts[i + 1];
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
      const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
      const d = hypot(px - bx * h, py - by * h, pz - bz * h) - (a[3] + (b[3] - a[3]) * h);
      if (d < best) { best = d; u = (i + h) / 5; }
    }
    for (let pass = 0; ; pass++) {
      const i = min(n - 2, floor(u)), t = u - i, [X, Y, Z, R] = cubic[i];
      const at = (c) => c[0] + t * (c[1] + t * (c[2] + t * c[3])), slope = (c) => c[1] + t * (2 * c[2] + t * 3 * c[3]);
      const dx = x - at(X), dy = y - at(Y), dz = z - at(Z), dist = hypot(dx, dy, dz);
      if (pass === 2) return dist - max(1e-4, at(R));
      const sx = slope(X), sy = slope(Y), sz = slope(Z);
      u = clamp(u + clamp((dx * sx + dy * sy + dz * sz + slope(R) * dist) / (sx * sx + sy * sy + sz * sz || 1), -0.2, 0.2), 0, n - 1);
    }
  };
}
export const box = ([cx, cy, cz], [hx, hy, hz], r = 0) => (x, y, z) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

export const torus = ([cx, cy, cz], R, r) => (x, y, z) => hypot(hypot(x - cx, z - cz) - R, y - cy) - r;

/** A turned form: profile is [[radius, height], ...] from bottom to top, closed at the axis. */
export function turned(profile, perSpan = 6) {
  const p = curve(profile, perSpan).map(([r, y]) => [max(0, r), y]);
  p.unshift([0, p[0][1]]);
  p.push([0, p[p.length - 1][1]]);
  return (x, y, z) => {
    const q = hypot(x, z);
    let d = Infinity, inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, ay] = p[j], [bx, by] = p[i];
      const ex = bx - ax, ey = by - ay, wx = q - ax, wy = y - ay;
      const len = ex * ex + ey * ey;
      const h = len ? clamp((wx * ex + wy * ey) / len) : 0;
      // The closing edge along the axis is not a surface.
      if (i !== 0) d = min(d, hypot(wx - ex * h, wy - ey * h));
      if (ay > y !== by > y && q < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}

// ---- joining and shaping ------------------------------------------------------

export const smin = (a, b, k) => {
  if (k <= 0) return min(a, b);
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};

/** Melt volumes together. k is the width of the join: large for a soft merge, small for a firm one. */
export const blend = (k, ...fs) => (x, y, z) => {
  let d = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k);
  return d;
};
export const union = (...fs) => blend(0, ...fs);
/** Take g away from f. k softens the lip: give it two to three grid cells, or the sharp edge comes out ragged. */
export const cut = (f, g, k = 0) => (x, y, z) => -smin(-f(x, y, z), g(x, y, z), k);
export const intersect = (f, g, k = 0) => (x, y, z) => -smin(-f(x, y, z), -g(x, y, z), k);
/** The volume and its mirror image across x = 0. k melts the two where they meet. */
export const mirror = (f, k = 0) => (x, y, z) => smin(f(x, y, z), f(-x, y, z), k);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
/** Scale a volume by [sx, sy, sz], about a centre. Use it to flatten a spine into a blade or a paddle. */
export const scale = (f, [sx, sy, sz], [cx, cy, cz] = [0, 0, 0]) => {
  const s = min(sx, sy, sz);
  return (x, y, z) => f((x - cx) / sx + cx, (y - cy) / sy + cy, (z - cz) / sz + cz) * s;
};
/** Rotate by [rx, ry, rz] radians (x first), about a pivot, then move by t. */
export function place(f, t = [0, 0, 0], r = [0, 0, 0], pivot = [0, 0, 0]) {
  const [a, b, c] = r, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  return (x, y, z) => {
    let px = x - t[0] - pivot[0], py = y - t[1] - pivot[1], pz = z - t[2] - pivot[2];
    [px, py] = [cc * px + sc * py, -sc * px + cc * py];
    [px, pz] = [cb * px - sb * pz, sb * px + cb * pz];
    [py, pz] = [ca * py + sa * pz, -sa * py + ca * pz];
    return f(px + pivot[0], py + pivot[1], pz + pivot[2]);
  };
}
/** Push the surface out by amount(x, y, z). Keep it small next to the form: lumps, folds, bark. */
export const displace = (f, amount) => (x, y, z) => {
  const d = f(x, y, z);
  return abs(d) > 0.5 ? d : d - amount(x, y, z);
};
/** Draw a soft line into the surface: a seam, a fold, a crack, a mouth. line is any thin volume, such as a spine. Negative depth raises it. */
export const groove = (f, line, width, depth) => (x, y, z) => {
  const d = f(x, y, z);
  if (abs(d) > width * 6 + abs(depth)) return d;
  const l = max(0, line(x, y, z)) / width;
  return d + depth * Math.exp(-l * l);
};

// ---- colour ------------------------------------------------------------------

/** "#rgb", "#rrggbb" or "oklch(0.7 0.1 60)" to linear RGB, which is what vertex colours need. Anything else throws. */
export function hex(s) {
  const lch = /^\s*oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+|none)(?:deg)?\s*\)\s*$/i.exec(s);
  if (lch) {
    const L = lch[1] / (lch[2] ? 100 : 1), C = lch[3] * (lch[4] ? 0.004 : 1), H = ((parseFloat(lch[5]) || 0) * Math.PI) / 180, a = C * cos(H), b = C * sin(H);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, q = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q].map((v) => clamp(v));
  }
  if (/^#[0-9a-f]{3}$/i.test(s)) s = "#" + [...s.slice(1)].map((c) => c + c).join("");
  if (!/^#[0-9a-f]{6}$/i.test(s)) throw new Error(`hex() needs #rgb, #rrggbb or oklch(L C H), got "${s}"`);
  const n = parseInt(s.replace("#", ""), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
}
export const mixColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** Repeating bands, 0 to 1. duty is the share that is marked, soft the width of the edge. Add noise to coord, or it reads as fabric. */
export function band(coord, duty = 0.4, soft = 0.12) {
  const t = abs(coord - floor(coord) - 0.5) * 2;
  return 1 - smoothstep(duty - soft, duty + soft, t);
}

// ---- skin --------------------------------------------------------------------

const DIRS = Array.from({ length: 14 }, (_, i) => {
  const y = 1 - (i + 0.5) / 14, r = sqrt(1 - y * y), a = i * 2.399963;
  return [r * cos(a), y, r * sin(a)];
});

/**
 * Pull one skin over a field.
 *   bounds   [[x0, y0, z0], [x1, y1, z1]], with a little room round the form. What leaves them is cut off and counted
 *   detail   cells along the longest side: 60 to look, 110 for a page, 160 for a close-up
 *   ground   height of the floor: the form is cut flat there, and the occlusion darkens where it stands
 *   reach    how far occlusion looks, as a share of the size (0.12)
 *   paint    ({ x, y, z, nx, ny, nz, ao, thickness, curvature }) => linear [r, g, b]
 *   extra    { name: [itemSize, (point) => number | number[]] } for fur length, joint weights, masks
 * Returns typed arrays, plus stats { vertices, triangles, open, clipped, thin, ms }. open and clipped must be 0:
 * clipped means the form leaves the bounds, open means a field is far from a true distance.
 * thin counts points on walls under two cells. A few are a sharp tip. Above about 60 it is a wall that tears: thicken it or raise detail.
 * thinAt is the middle of them, so you can find the place.
 */
export function buildForm(form, { bounds, detail = 110, ground = null, reach = 0.12, paint = null, extra = {} }) {
  const t0 = performance.now();
  const lo = [...bounds[0]], hi = bounds[1];
  const h = max(...hi.map((v, i) => v - lo[i])) / detail, B = 6;
  if (ground !== null) lo[1] = min(lo[1], ground - h * 2.5);
  const size = hi.map((v, i) => v - lo[i]);
  const field = ground === null ? form : (x, y, z) => max(form(x, y, z), ground - y);
  const n = size.map((s) => ceil(ceil(s / h) / B) * B + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const grid = new Float32Array(n[0] * n[1] * n[2]).fill(NaN);
  const ids = new Int32Array(grid.length).fill(-1);
  let clipped = 0, thin = 0;
  const thinAt = [0, 0, 0];

  // Only blocks the surface can pass through are sampled. The factor allows for fields that are not exact distances.
  const reachB = (B * h * sqrt(3)) / 2 * 1.9, blocks = [];
  for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
    const m = B / 2;
    if (abs(field(lo[0] + (i + m) * h, lo[1] + (j + m) * h, lo[2] + (k + m) * h)) < reachB) blocks.push([i, j, k]);
  }
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k <= bk + B; k++) for (let j = bj; j <= bj + B; j++) for (let i = bi; i <= bi + B; i++) {
      const c = at(i, j, k);
      if (grid[c] !== grid[c]) {
        grid[c] = field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
        if (grid[c] < 0 && (!i || !j || !k || i === n[0] - 1 || j === n[1] - 1 || k === n[2] - 1)) { grid[c] = h * 0.01; clipped++; }
      }
    }

  // One vertex per cell the surface crosses, at the middle of its crossings.
  const pos = [];
  const EDGES = [];
  for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) EDGES.push([[0, u, v], [1, u, v]], [[u, 0, v], [u, 1, v]], [[u, v, 0], [u, v, 1]]);
  const eachCell = (fn) => {
    for (const [bi, bj, bk] of blocks)
      for (let k = bk; k < bk + B; k++) for (let j = bj; j < bj + B; j++) for (let i = bi; i < bi + B; i++) fn(i, j, k);
  };
  eachCell((i, j, k) => {
    let c = 0, sx = 0, sy = 0, sz = 0;
    for (const [a, b] of EDGES) {
      const va = grid[at(i + a[0], j + a[1], k + a[2])], vb = grid[at(i + b[0], j + b[1], k + b[2])];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      sx += mix(a[0], b[0], t); sy += mix(a[1], b[1], t); sz += mix(a[2], b[2], t);
      c++;
    }
    if (!c) return;
    ids[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / c) * h, lo[1] + (j + sy / c) * h, lo[2] + (k + sz / c) * h);
  });

  const index = [];
  let open = 0;
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) { open++; return; }
    if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d);
  };
  eachCell((i, j, k) => {
    const s = grid[at(i, j, k)] < 0;
    const id = (a, b, c) => (a < 0 || b < 0 || c < 0 ? -1 : ids[at(a, b, c)]);
    if (s !== grid[at(i + 1, j, k)] < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !s);
    if (s !== grid[at(i, j + 1, k)] < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !s);
    if (s !== grid[at(i, j, k + 1)] < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !s);
  });

  const count = pos.length / 3, S = max(...size);
  const position = new Float32Array(pos), normal = new Float32Array(count * 3);
  const ao = new Float32Array(count), thickness = new Float32Array(count), curvature = new Float32Array(count);
  const color = paint ? new Float32Array(count * 3) : null;
  const extras = Object.fromEntries(Object.entries(extra).map(([k, [itemSize]]) => [k, { itemSize, array: new Float32Array(count * itemSize) }]));
  const e = h * 0.6, floorAt = ground ?? -Infinity;
  // Far occlusion rays and thickness read a coarse copy of the field: they are soft anyway, and there are many of them.
  const H = S / 44, m = size.map((v) => ceil(v / H) + 2), rough = new Float32Array(m[0] * m[1] * m[2]);
  for (let k = 0, c = 0; k < m[2]; k++) for (let j = 0; j < m[1]; j++) for (let i = 0; i < m[0]; i++) rough[c++] = field(lo[0] + i * H, lo[1] + j * H, lo[2] + k * H);
  const far = (x, y, z) => {
    const fx = (x - lo[0]) / H, fy = (y - lo[1]) / H, fz = (z - lo[2]) / H;
    const cx = clamp(fx, 0, m[0] - 1.001), cy = clamp(fy, 0, m[1] - 1.001), cz = clamp(fz, 0, m[2] - 1.001);
    const i = floor(cx), j = floor(cy), k = floor(cz), u = cx - i, v = cy - j, w = cz - k, o = i + m[0] * (j + m[1] * k), Y = m[0], Z = m[0] * m[1];
    const d = mix(mix(mix(rough[o], rough[o + 1], u), mix(rough[o + Y], rough[o + Y + 1], u), v), mix(mix(rough[o + Z], rough[o + Z + 1], u), mix(rough[o + Z + Y], rough[o + Z + Y + 1], u), v), w);
    return d + hypot(fx - cx, fy - cy, fz - cz) * H;
  };
  const g = [0, 0, 0];
  const gradient = (x, y, z) => {
    g[0] = field(x + e, y, z) - field(x - e, y, z);
    g[1] = field(x, y + e, z) - field(x, y - e, z);
    g[2] = field(x, y, z + e) - field(x, y, z - e);
    return hypot(g[0], g[1], g[2]) || 1e-9;
  };
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let x = position[o], y = position[o + 1], z = position[o + 2];
    // Slide the vertex onto the real surface: this is what removes the grid from the shading.
    for (let s = 0; s < 2; s++) {
      const l = gradient(x, y, z), step = clamp(field(x, y, z) / (l / (2 * e)), -h * 0.5, h * 0.5) / l;
      x -= g[0] * step; y -= g[1] * step; z -= g[2] * step;
    }
    const l = gradient(x, y, z), nx = g[0] / l, ny = g[1] / l, nz = g[2] / l;
    position[o] = x; position[o + 1] = y; position[o + 2] = z;
    normal[o] = nx; normal[o + 1] = ny; normal[o + 2] = nz;

    // A sharp point is thin at its tip only; a wall is thin all over, and the grid tears its edge into teeth.
    // The flat cut at the floor is not a wall.
    if (y > floorAt + h * 3 && field(x - nx * h * 1.8, y - ny * h * 1.8, z - nz * h * 1.8) > 0) { thin++; thinAt[0] += x; thinAt[1] += y; thinAt[2] += z; }

    // Occlusion: how much of the space above this point is filled. Rays are spread round the normal.
    const [ux, uy, uz] = abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny];
    const ul = hypot(ux, uy, uz) || 1, ax = ux / ul, ay = uy / ul, az = uz / ul;
    const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
    let blocked = 0, weight = 0;
    for (const [dx, dy, dz] of DIRS) {
      const rx = ax * dx + nx * dy + bx * dz, ry = ay * dx + ny * dy + by * dz, rz = az * dx + nz * dy + bz * dz;
      let shut = 0;
      for (const s of [0.18, 0.5, 1]) {
        const t = S * reach * s, qx = x + rx * t + nx * e, qy = y + ry * t + ny * e, qz = z + rz * t + nz * e;
        // Clear space at distance t along a ray leaving at height dy is t * dy, not t.
        shut = max(shut, (1 - clamp(min(s < 0.3 ? field(qx, qy, qz) : far(qx, qy, qz), qy - floorAt) / (t * dy))) * (1 - s * 0.45));
      }
      blocked += shut * dy; weight += dy;
    }
    ao[i] = 1 - blocked / weight;
    const q = S * 0.1;
    let deep = 0;
    for (const s of [0.25, 0.6, 1]) deep += clamp(-far(x - nx * q * s, y - ny * q * s, z - nz * q * s) / (q * s * 0.9)) / 3;
    thickness[i] = deep;
    // Positive on ridges, negative in creases; about 1 where the surface turns within a fiftieth of its size.
    const c = S * 0.012;
    const lap = field(x + c, y, z) + field(x - c, y, z) + field(x, y + c, z) + field(x, y - c, z) + field(x, y, z + c) + field(x, y, z - c) - 6 * field(x, y, z);
    curvature[i] = clamp((lap / (c * c)) * S * 0.01, -1, 1);

    const p = { x, y, z, nx, ny, nz, ao: ao[i], thickness: deep, curvature: curvature[i] };
    if (color) color.set(paint(p), o);
    for (const k in extras) extras[k].array.set([extra[k][1](p)].flat(), i * extras[k].itemSize);
  }
  return {
    position, normal, color, ao, thickness, curvature, extras, index: new Uint32Array(index),
    stats: { vertices: count, triangles: index.length / 3, open, clipped, thin, thinAt: thin ? thinAt.map((v) => +(v / thin).toFixed(2)) : null, ms: round(performance.now() - t0) },
  };
}

/**
 * A thin bent sheet with two sides and a closed rim: a leaf, a petal, a feather, a wing, cloth, paper.
 *   point   (u, v) => [x, y, z], u across and v along, both 0 to 1. The front side is du x dv
 *   nu, nv  segments. wall: thickness of the sheet
 *   ao      (x, y, z) => 0..1, for what stands on it: a clamped distance to the other form is enough
 *   paint   as in buildForm(), plus u, v and side (1 front, -1 back). Paint the veins along u and v
 * The result works like that of buildForm(): toGeometry(), packMesh(). To make many, give point a seed and instance a few.
 */
export function sheet(point, { nu = 24, nv = 60, wall = 0.01, ao = () => 1, paint = null, extra = {} }) {
  const t0 = performance.now(), row = nu + 1, half = row * (nv + 1), count = half * 2;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = paint ? new Float32Array(count * 3) : null;
  const shade = new Float32Array(count), thickness = new Float32Array(count).fill(0.06), curvature = new Float32Array(count);
  const extras = Object.fromEntries(Object.entries(extra).map(([k, [itemSize]]) => [k, { itemSize, array: new Float32Array(count * itemSize) }]));
  const grid = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = point(i / nu, j / nv); grid.push(p); p.forEach((v, k) => { lo[k] = min(lo[k], v); hi[k] = max(hi[k], v); }); }
  const S = max(...hi.map((v, k) => v - lo[k])), eu = 0.5 / nu, ev = 0.5 / nv;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const c = i + j * row, u = i / nu, v = j / nv, p = grid[c];
    // At a pointed tip the width is zero and there is no direction across, so the slope is taken a little way in.
    const a = clamp(u, eu, 1 - eu), b = clamp(v, ev * 2, 1 - ev * 2);
    const m = point(a, b), l = point(a - eu, b), r = point(a + eu, b), d = point(a, b - ev), t = point(a, b + ev);
    const U = r.map((q, k) => q - l[k]), V = t.map((q, k) => q - d[k]);
    let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const len = hypot(...n) || 1; n = n.map((q) => q / len);
    // How far the middle stands above its neighbours: positive on a raised vein.
    const rise = (x, y, w) => { const g = hypot(...w) / 2 || 1; return m.reduce((q, k, o) => q + (k - (x[o] + y[o]) / 2) * n[o], 0) / (g * g); };
    const bend = clamp((rise(l, r, U) + rise(d, t, V)) * S * 0.02, -1, 1);
    for (const side of [1, -1]) {
      const o = side > 0 ? c : c + half, q = [0, 1, 2].map((k) => p[k] + (n[k] * wall * side) / 2);
      position.set(q, o * 3); normal.set(n.map((k) => k * side), o * 3);
      shade[o] = clamp(ao(...q)); curvature[o] = bend * side;
      const at = { x: q[0], y: q[1], z: q[2], nx: n[0] * side, ny: n[1] * side, nz: n[2] * side, u, v, side, ao: shade[o], thickness: thickness[o], curvature: curvature[o] };
      if (color) color.set(paint(at), o * 3);
      for (const k in extras) extras[k].array.set([extra[k][1](at)].flat(), o * extras[k].itemSize);
    }
  }
  const index = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = i + j * row, b = a + 1, c = a + row, d = c + 1, h = half;
    index.push(a, b, d, a, d, c, a + h, d + h, b + h, a + h, c + h, d + h);
  }
  const rim = (a, b) => index.push(a, a + half, b + half, a, b + half, b);
  for (let i = 0; i < nu; i++) { rim(i, i + 1); rim(i + 1 + nv * row, i + nv * row); }
  for (let j = 0; j < nv; j++) { rim((j + 1) * row, j * row); rim(nu + j * row, nu + (j + 1) * row); }
  return { position, normal, color, ao: shade, thickness, curvature, extras, index: new Uint32Array(index),
    stats: { vertices: count, triangles: index.length / 3, open: 0, clipped: 0, thin: 0, thinAt: null, ms: round(performance.now() - t0) } };
}

/** A three.js geometry. Attributes: position, normal, color, ao, thickness, curvature, and each extra by name. */
export function toGeometry(THREE, mesh) {
  const g = new THREE.BufferGeometry();
  const set = (name, array, itemSize) => array && g.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  set("position", mesh.position, 3); set("normal", mesh.normal, 3); set("color", mesh.color, 3);
  set("ao", mesh.ao, 1); set("thickness", mesh.thickness, 1); set("curvature", mesh.curvature, 1);
  for (const [k, { array, itemSize }] of Object.entries(mesh.extras ?? {})) set(k, array, itemSize);
  g.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  g.userData.form = mesh.stats; // scripts/asset-sheet.mjs reads it
  return g;
}

/**
 * Smooth shading for bevelled geometry (ExtrudeGeometry, merged boxes): curves lose their bands, flat panels stay flat,
 * and corners sharper than angle (radians) stay sharp. Plain averaging, as in toCreasedNormals, streaks the panels,
 * because a sliver of bevel counts as much as the whole panel. Here each flat area counts by its size.
 * Returns a new geometry without an index. Do it once, when the geometry is made.
 */
export function smoothEdges(THREE, geometry, angle = 0.6) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const p = g.attributes.position.array, n = p.length / 9, ids = new Int32Array(n * 3), at = new Map();
  for (let i = 0; i < n * 3; i++) {
    const k = p[i * 3].toFixed(5) + "," + p[i * 3 + 1].toFixed(5) + "," + p[i * 3 + 2].toFixed(5);
    if (!at.has(k)) at.set(k, at.size);
    ids[i] = at.get(k);
  }
  const face = new Float64Array(n * 3), area = new Float64Array(n), group = Int32Array.from({ length: n }, (_, i) => i);
  const root = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const dot = (a, b) => face[a * 3] * face[b * 3] + face[a * 3 + 1] * face[b * 3 + 1] + face[a * 3 + 2] * face[b * 3 + 2];
  const edges = new Map(), around = Array.from({ length: at.size }, () => []);
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = hypot(x, y, z);
    area[t] = l / 2;
    if (l > 1e-14) face.set([x / l, y / l, z / l], t * 3);
    for (let k = 0; k < 3; k++) {
      const a = ids[t * 3 + k], b = ids[t * 3 + ((k + 1) % 3)], key = a < b ? a * 4294967 + b : b * 4294967 + a, other = edges.get(key);
      around[a].push(t);
      if (other === undefined) edges.set(key, t); else if (dot(t, other) > 0.99999) group[root(t)] = root(other); // one flat panel
    }
  }
  const size = new Float64Array(n);
  for (let t = 0; t < n; t++) size[root(t)] += area[t];
  const normal = new Float32Array(n * 9), limit = cos(angle);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    let x = 0, y = 0, z = 0;
    const done = new Set();
    for (const q of around[ids[t * 3 + k]]) {
      const r = root(q);
      if (done.has(r) || (q !== t && dot(t, q) < limit)) continue;
      done.add(r); x += face[q * 3] * size[r]; y += face[q * 3 + 1] * size[r]; z += face[q * 3 + 2] * size[r];
    }
    const l = hypot(x, y, z) || 1;
    normal.set([x / l, y / l, z / l], t * 9 + k * 3);
  }
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  return g;
}

/**
 * A compact file for forms made at build time: a JSON header, then 16-bit positions and 8-bit
 * everything else. Write it from Node (gzip it, or let the host), fetch it, and unpackMesh().
 * extras must hold values from 0 to 1.
 */
export function packMesh(mesh) {
  const n = mesh.position.length / 3;
  const lo = [0, 1, 2].map((k) => { let m = Infinity; for (let i = k; i < n * 3; i += 3) m = min(m, mesh.position[i]); return m; });
  let span = 0;
  for (let i = 0; i < n * 3; i++) span = max(span, mesh.position[i] - lo[i % 3]);
  const parts = [["index", new Uint32Array(mesh.index)], ["position", Uint16Array.from(mesh.position, (v, i) => round(((v - lo[i % 3]) / span) * 65535))]];
  const byte = (name, a, signed) => a && parts.push([name, signed ? Int8Array.from(a, (v) => round(clamp(v, -1, 1) * 127)) : Uint8Array.from(a, (v) => round(clamp(v) * 255))]);
  byte("normal", mesh.normal, true); byte("curvature", mesh.curvature, true);
  byte("color", mesh.color && mesh.color.map((v) => sqrt(clamp(v)))); // square root keeps the darks
  byte("ao", mesh.ao); byte("thickness", mesh.thickness);
  for (const [k, { array }] of Object.entries(mesh.extras ?? {})) byte(`extra:${k}`, array);
  const head = { lo, span, parts: parts.map(([name, a]) => [name, a.length]), items: Object.fromEntries(Object.entries(mesh.extras ?? {}).map(([k, v]) => [k, v.itemSize])) };
  let json = JSON.stringify(head);
  json += " ".repeat((4 - ((json.length + 4) % 4)) % 4);
  const out = new Uint8Array(4 + json.length + parts.reduce((s, [, a]) => s + a.byteLength, 0));
  new DataView(out.buffer).setUint32(0, json.length, true);
  out.set(new TextEncoder().encode(json), 4);
  let o = 4 + json.length;
  for (const [, a] of parts) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o); o += a.byteLength; }
  return out;
}
export function unpackMesh(buffer) {
  if (ArrayBuffer.isView(buffer)) buffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const len = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, len)));
  const mesh = { extras: {} };
  let o = 4 + len;
  for (const [name, n] of head.parts) {
    const T = name === "index" ? Uint32Array : name === "position" ? Uint16Array : name === "normal" || name === "curvature" ? Int8Array : Uint8Array;
    const raw = new T(buffer.slice(o, o + n * T.BYTES_PER_ELEMENT));
    o += raw.byteLength;
    if (name === "index") mesh.index = raw;
    else if (name === "position") mesh.position = Float32Array.from(raw, (v, i) => (v / 65535) * head.span + head.lo[i % 3]);
    else {
      const a = Float32Array.from(raw, T === Int8Array ? (v) => v / 127 : name === "color" ? (v) => (v / 255) ** 2 : (v) => v / 255);
      if (name.startsWith("extra:")) mesh.extras[name.slice(6)] = { array: a, itemSize: head.items[name.slice(6)] };
      else mesh[name] = a;
    }
  }
  return mesh;
}

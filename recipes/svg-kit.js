/*
 * svg-kit.js: drawing tools for SVG illustration. Pure functions that return path data and markup.
 *
 * Job in a design: hand-typed SVG falls back on circles, boxes and even strokes, which is
 * why it reads as clip art. These are the tools an illustrator uses instead: a contour that
 * bends, a line that swells and tapers, straight-sided things in true perspective, a bent form
 * drawn as one shape, shadow that has a shape, marks that wrap the form, a rough edge, and a
 * colour that shifts in hue as it darkens. It has no style and no subject of its own.
 *
 *   import { svg, shape, limb, brush, bands, tuftEdge, tone, joint } from "./svg-kit.js";
 *   const arm = limb([[120, 80], ...joint([120, 80], [190, 150], 60, 55, 1), [190, 150]], [16, 12, 8]);
 *   const art = svg({ box: [0, 0, 480, 360], title: "…", body:
 *     shape("lamp-arm", arm.d, "#c98b5a", { light: [-1, -1], depth: 7 }) +
 *     `<path d="${brush([[130, 70], [170, 96], [188, 140]], 3.5)}" fill="#3b2416"/>` });
 *
 * Use it in a small build script (Node) that writes the .svg, or in the page. Colours are
 * parameters: pass the DESIGN.md palette. Every random choice takes a seed, so a drawing is
 * the same on each build. For a subject that is hard to draw from memory, or that appears
 * in several poses, build it in 3D once and use recipes/form-to-svg.js.
 *
 * Read references/svg-drawing.md first: the order of work, and what to check.
 * Not for: icons at 16 to 24 px (draw those on the pixel grid), or type.
 * Reduced motion: nothing moves. Name the groups you want to animate, and gate that separately.
 * Points are [x, y]; y grows downward. No packages.
 */

const { sin, cos, atan2, hypot, min, max, abs, PI, sqrt, acos, round, floor, ceil } = Math;
const R = (v) => +v.toFixed(1);
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** A repeatable random source: const r = rng(7); r() is 0 to 1. */
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- colour ----------------------------------------------------------------------

const toLab = (h) => {
  const lch = /^\s*oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+|none)(?:deg)?\s*\)\s*$/i.exec(h);
  if (lch) { const C = lch[3] * (lch[4] ? 0.004 : 1), H = ((parseFloat(lch[5]) || 0) * PI) / 180; return [lch[1] / (lch[2] ? 100 : 1), C * cos(H), C * sin(H)]; }
  if (/^#[0-9a-f]{3}$/i.test(h)) h = "#" + [...h.slice(1)].map((c) => c + c).join("");
  if (!/^#[0-9a-f]{6}$/i.test(h)) throw new Error(`a colour must be #rgb, #rrggbb or oklch(L C H), got "${h}"`);
  const n = parseInt(h.replace("#", ""), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromLab = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return "#" + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * max(v, 0) ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");
};
/**
 * The same colour in shadow (amount below 0) or light (above 0), -1 to 1. Shadows turn toward
 * cool and keep their chroma, lights turn toward warm: mixing with black or white makes mud and chalk.
 */
export function tone(color, amount, { cool = 285, warm = 85, shift = 0.22 } = {}) {
  const [L, a, b] = toLab(color), C = hypot(a, b);
  if (!amount) return fromLab([L, a, b]);
  const target = ((amount < 0 ? cool : warm) * PI) / 180, k = abs(amount) * shift;
  const nL = amount < 0 ? L * (1 + amount * 0.62) : L + (0.97 - L) * amount * 0.8;
  const nC = max(C * (1 - abs(amount) * (amount < 0 ? 0.1 : 0.35)), 0.012);
  const h0 = C < 0.01 ? target : atan2(b, a);
  const turn = atan2(sin(target - h0), cos(target - h0));
  const h = h0 + clamp(turn, -1.2, 1.2) * k;
  return fromLab([nL, nC * cos(h), nC * sin(h)]);
}

// ---- curves -----------------------------------------------------------------------

/** Points along a smooth curve through the given points. Extra numbers on a point (a width) are bent with it. */
export function along(points, { closed = false, per = 10 } = {}) {
  const n = points.length, out = [], at = (i) => (closed ? points[((i % n) + n) % n] : points[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      out.push(p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
    }
  }
  if (!closed) out.push([...points[n - 1]]);
  return out;
}

/** Path data through a few well-placed points. Mark a point sharp with a third value: [x, y, "sharp"]. */
export function contour(points, { closed = true } = {}) {
  const n = points.length, at = (i) => (closed ? points[((i % n) + n) % n] : points[clamp(i, 0, n - 1)]);
  let d = `M${R(points[0][0])} ${R(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const len = hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const handle = (a, b, c, sharp) => { // toward the neighbours, never longer than a third of this span
      if (sharp) return [0, 0];
      const x = c[0] - a[0], y = c[1] - a[1], l = hypot(x, y) || 1;
      return [(x / l) * len * 0.36, (y / l) * len * 0.36];
    };
    const h1 = handle(p0, p1, p2, p1[2]), h2 = handle(p1, p2, p3, p2[2]);
    d += `C${R(p1[0] + h1[0])} ${R(p1[1] + h1[1])} ${R(p2[0] - h2[0])} ${R(p2[1] - h2[1])} ${R(p2[0])} ${R(p2[1])}`;
  }
  return d + (closed ? "Z" : "");
}

/**
 * The fewest cubic curves that follow a dense line within a tolerance, with real corners kept.
 * This is what makes traced or generated outlines clean, small and easy to animate.
 */
export function fit(points, { closed = false, tolerance = 0.35, corner = 50 } = {}) {
  let p = points.filter((q, i) => !i || hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) > 1e-3);
  if (closed && p.length > 1 && hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-3) p = p.slice(0, -1);
  const n = p.length;
  if (n < 3) return "";
  const dir = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // A corner is a sharp turn measured over a few points on each side, and the sharpest one nearby.
  const reach = max(2, min(4, floor(n / 12)));
  const turns = p.map((q, i) => {
    if (!closed && (i < reach || i >= n - reach)) return 0;
    const a = dir(p[(i - reach + n) % n], q), b = dir(q, p[(i + reach) % n]);
    return (acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)) * 180) / PI;
  });
  let cuts = turns.map((t, i) => (t > corner && turns.every((u, j) => { const k = min(abs(i - j), closed ? n - abs(i - j) : Infinity); return k === 0 || k > reach || u < t || (u === t && j > i); }) ? i : -1)).filter((i) => i >= 0);
  if (closed) {
    if (!cuts.length) cuts = [0];
    p = [...p.slice(cuts[0]), ...p.slice(0, cuts[0]), p[cuts[0]]];
    cuts = [...cuts.map((c) => c - cuts[0]), n];
  } else cuts = [0, ...cuts, n - 1];
  const smoothLoop = closed && cuts.length === 2 && turns[0] <= corner;
  const tangent = (i, side) => dir(p[i], p[clamp(i + side * 2, 0, p.length - 1)]);
  const curves = [];
  const bez = (c, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]); };
  const solve = (a, b, t1, t2, depth) => {
    const m = b - a, A = p[a], B = p[b], span = hypot(B[0] - A[0], B[1] - A[1]);
    if (m < 2) { curves.push([A, [A[0] + (t1[0] * span) / 3, A[1] + (t1[1] * span) / 3], [B[0] + (t2[0] * span) / 3, B[1] + (t2[1] * span) / 3], B]); return; }
    let u = [0];
    for (let i = a + 1; i <= b; i++) u.push(u.at(-1) + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const total = u.at(-1);
    u = u.map((v) => v / total);
    let curve, worst, split;
    for (let pass = 0; pass < 5; pass++) {
      let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
      for (let i = 0; i <= m; i++) {
        const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t, q = p[a + i];
        const e = [0, 1].map((k) => q[k] - A[k] * (b0 + b1) - B[k] * (b2 + b3));
        c00 += b1 * b1; c01 += b1 * b2 * (t1[0] * t2[0] + t1[1] * t2[1]); c11 += b2 * b2;
        x0 += b1 * (e[0] * t1[0] + e[1] * t1[1]); x1 += b2 * (e[0] * t2[0] + e[1] * t2[1]);
      }
      const det = c00 * c11 - c01 * c01;
      let l = abs(det) > 1e-9 ? (x0 * c11 - x1 * c01) / det : 0, r = abs(det) > 1e-9 ? (c00 * x1 - c01 * x0) / det : 0;
      if (l < span * 0.05 || r < span * 0.05 || l > total * 1.5 || r > total * 1.5) l = r = total / 3;
      curve = [A, [A[0] + t1[0] * l, A[1] + t1[1] * l], [B[0] + t2[0] * r, B[1] + t2[1] * r], B];
      worst = 0; split = a + (m >> 1);
      for (let i = 1; i < m; i++) {
        const q = bez(curve, u[i]), e = hypot(q[0] - p[a + i][0], q[1] - p[a + i][1]);
        if (e > worst) { worst = e; split = a + i; }
      }
      if (worst < tolerance || worst > tolerance * 6) break;
      for (let i = 1; i < m; i++) { // slide each sample to its nearest place on the curve
        const t = u[i], s = 1 - t, q = bez(curve, t), P = p[a + i];
        const g = [0, 1].map((k) => 3 * (s * s * (curve[1][k] - curve[0][k]) + 2 * s * t * (curve[2][k] - curve[1][k]) + t * t * (curve[3][k] - curve[2][k])));
        const w = [0, 1].map((k) => 6 * (s * (curve[2][k] - 2 * curve[1][k] + curve[0][k]) + t * (curve[3][k] - 2 * curve[2][k] + curve[1][k])));
        const f = (q[0] - P[0]) * g[0] + (q[1] - P[1]) * g[1], df = g[0] ** 2 + g[1] ** 2 + (q[0] - P[0]) * w[0] + (q[1] - P[1]) * w[1];
        if (abs(df) > 1e-9) u[i] = clamp(t - f / df);
      }
    }
    if (worst < tolerance || depth > 24) { curves.push(curve); return; }
    split = clamp(split, a + 1, b - 1);
    const mid = dir(p[max(a, split - 2)], p[min(b, split + 2)]);
    solve(a, split, t1, [-mid[0], -mid[1]], depth + 1);
    solve(split, b, mid, t2, depth + 1);
  };
  for (let i = 0; i < cuts.length - 1; i++) {
    let t1 = tangent(cuts[i], 1), t2 = tangent(cuts[i + 1], -1);
    if (smoothLoop) { t1 = dir(p[p.length - 3], p[2]); t2 = [-t1[0], -t1[1]]; }
    solve(cuts[i], cuts[i + 1], t1, t2, 0);
  }
  return `M${R(p[0][0])} ${R(p[0][1])}` + curves.map((c) => `C${c.slice(1).map((q) => `${R(q[0])} ${R(q[1])}`).join(" ")}`).join("") + (closed ? "Z" : "");
}

// ---- lines ------------------------------------------------------------------------------

const normals = (p, closed) => p.map((_, i) => {
  const n = p.length, a = p[closed ? (i - 1 + n) % n : max(0, i - 1)], b = p[closed ? (i + 1) % n : min(n - 1, i + 1)];
  const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
});

/**
 * A line with a body: thin where it starts and ends, full in the middle, slightly uneven. Fill it, do not stroke it.
 *   width    the widest point, in units
 *   taper    [start, end] shares of the length that thin out; [0, 0.6] is a flick, [0.3, 0.3] a contour
 *   wobble   0 to 1, how unsteady the hand is
 */
export function brush(points, width = 3, { taper = [0.25, 0.4], wobble = 0.15, seed = 1 } = {}) {
  const p = along(points, { per: 8 }), N = normals(p), r = rng(seed), k = [r(), r(), r()].map((v) => v * 6.28);
  const n = p.length - 1;
  const w = p.map((_, i) => {
    const t = i / n, a = taper[0] ? clamp(t / taper[0]) : 1, b = taper[1] ? clamp((1 - t) / taper[1]) : 1;
    return max(0.12, (width / 2) * sqrt(a * (2 - a)) * sqrt(b * (2 - b)) * (1 + wobble * 0.5 * (sin(t * 7 + k[0]) + sin(t * 17 + k[1]) * 0.5)));
  });
  const L = p.map((q, i) => [q[0] + N[i][0] * w[i], q[1] + N[i][1] * w[i]]), Q = p.map((q, i) => [q[0] - N[i][0] * w[i], q[1] - N[i][1] * w[i]]);
  return fit([...L, ...Q.reverse()], { closed: true, tolerance: max(0.12, width * 0.05), corner: 70 });
}

/**
 * An outline whose weight follows the light: heavy on the shadow side, thin toward the light.
 * points: a closed, dense line (along(..., { closed: true }), or a contour from form-to-svg.js).
 */
export function outline(points, { thin = 0.8, thick = 3, light = [-1, -1] } = {}) {
  const N = normals(points, true), l = hypot(...light) || 1;
  let area = 0;
  points.forEach((a, i) => { const b = points[(i + 1) % points.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const out = area > 0 ? -1 : 1; // the outward side, whichever way the line runs
  const w = N.map((v) => lerp(thin, thick, clamp(0.5 - (0.5 * out * (v[0] * light[0] + v[1] * light[1])) / l)));
  const smooth = w.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += w[(i + k + w.length) % w.length]; return s / 13; });
  const A = points.map((q, i) => [q[0] + N[i][0] * out * smooth[i] * 0.5, q[1] + N[i][1] * out * smooth[i] * 0.5]);
  const B = points.map((q, i) => [q[0] - N[i][0] * out * smooth[i] * 0.5, q[1] - N[i][1] * out * smooth[i] * 0.5]);
  return fit(A, { closed: true, tolerance: 0.25 }) + fit(B.reverse(), { closed: true, tolerance: 0.25 });
}

// ---- straight-sided things: buildings, rooms, furniture, packaging, devices, diagrams ------------

/**
 * One viewpoint for a whole drawing. Returns project([x, y, z]) => [x, y] on the page; y is up, and turn 0 looks at the +z side.
 *   turn, tilt   radians. Keep tilt 0 for upright walls; the eye level is then the height of center
 *   distance     how far the eye is, in object units: 3 to 5 times the subject is calm. Infinity gives a parallel (isometric) view
 *   center, at   this object point lands on this page point; scale: page units for one object unit there
 */
export function viewpoint({ turn = 0.6, tilt = 0, distance = 14, center = [0, 0, 0], at = [240, 180], scale = 40 } = {}) {
  const [ct, st, cp, sp] = [cos(turn), sin(turn), cos(tilt), sin(tilt)];
  return ([x, y, z]) => {
    const a = x - center[0], b = y - center[1], c = z - center[2], depth = a * st * cp + b * sp + c * ct * cp;
    const k = distance === Infinity ? scale : (scale * distance) / max(distance - depth, distance * 0.02);
    return [at[0] + (a * ct - c * st) * k, at[1] - (b * cp - (a * st + c * ct) * sp) * k];
  };
}
/** A plane to draw on: const wall = face(project, corner, [1,0,0], [0,1,0]); wall(u, v, out) is a page point, out lifts it off the plane along u x v. */
export function face(project, o, u, v) {
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return (a, b, out = 0) => project([0, 1, 2].map((k) => o[k] + u[k] * a + v[k] * b + n[k] * out));
}
/** Straight edges through points. round softens the corners, wobble (0 to 1) makes the edges hand-drawn; 0 is ruled. */
export function poly(points, { round: r0 = 0, wobble = 0, seed = 1 } = {}) {
  const n = points.length, r = rng(seed);
  const toward = (a, b, d) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, t = min(d, l * 0.45) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let d = "";
  points.forEach((p, i) => {
    const a = toward(p, points[(i - 1 + n) % n], r0), b = toward(p, points[(i + 1) % n], r0), e = toward(points[(i + 1) % n], p, r0);
    d += i ? "" : `M${R(a[0])} ${R(a[1])}`;
    if (r0) d += `Q${R(p[0])} ${R(p[1])} ${R(b[0])} ${R(b[1])}`;
    const l = hypot(e[0] - b[0], e[1] - b[1]) || 1, w = (r() - 0.5) * wobble * min(l * 0.04, 4);
    d += w ? `Q${R((b[0] + e[0]) / 2 - ((e[1] - b[1]) / l) * w)} ${R((b[1] + e[1]) / 2 + ((e[0] - b[0]) / l) * w)} ${R(e[0])} ${R(e[1])}` : `L${R(e[0])} ${R(e[1])}`;
  });
  return d + "Z";
}
/** A box between two opposite corners: the sides that face the viewer, each in its own tone of fill. light is a direction in object space.
 * Paint far things first. Above the eye level work from the top down (roof, cornice, then the wall under them); below it, from the ground up. */
export function block(project, a, b, fill, { light = [-0.5, 0.8, 0.6], contrast = 0.5, ...edges } = {}) {
  const lo = a.map((v, k) => min(v, b[k])), hi = a.map((v, k) => max(v, b[k])), l = hypot(...light) || 1;
  const P = (s) => project([0, 1, 2].map((k) => (s[k] === "1" ? hi[k] : lo[k])));
  const sides = [[[1, 0, 0], ["101", "100", "110", "111"]], [[-1, 0, 0], ["000", "001", "011", "010"]], [[0, 1, 0], ["011", "111", "110", "010"]], [[0, -1, 0], ["000", "100", "101", "001"]], [[0, 0, 1], ["001", "101", "111", "011"]], [[0, 0, -1], ["100", "000", "010", "110"]]];
  return sides.map(([n, c]) => {
    const q = c.map(P);
    let area = 0;
    q.forEach((p, i) => { const s = q[(i + 1) % 4]; area += p[0] * s[1] - s[0] * p[1]; });
    if (area > -0.02) return ""; // turned away
    const lit = (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / l;
    return `<path d="${poly(q, edges)}" fill="${tone(fill, clamp((lit - 0.45) * contrast * 1.6, -0.8, 0.5))}"/>`;
  }).join("");
}

/** Show inner only through an opening: the glass and room behind a window, the inside of a box, a drawer. d is the opening's path. */
export const through = (id, d, inner) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;

// ---- soft and bent forms -----------------------------------------------------------------------

/** One smooth shape along a bent line, with its own radius at each point: branches, handles, cables, rivers, limbs, leaves. Returns { d, points }. */
export function limb(points, radii, { round: caps = true } = {}) {
  if (Array.isArray(radii) && radii.length !== points.length) throw new Error(`limb() needs one radius per point: ${points.length} points, ${radii.length} radii`);
  const p = along(points.map((q, i) => [q[0], q[1], Array.isArray(radii) ? radii[i] : radii]), { per: 10 }), N = normals(p);
  const L = p.map((q, i) => [q[0] + N[i][0] * q[2], q[1] + N[i][1] * q[2]]), Q = p.map((q, i) => [q[0] - N[i][0] * q[2], q[1] - N[i][1] * q[2]]);
  const cap = (q, from) => caps && q[2] > 0.5 ? Array.from({ length: 7 }, (_, i) => { const a = from - (PI * (i + 1)) / 8; return [q[0] + cos(a) * q[2], q[1] + sin(a) * q[2]]; }) : [];
  const end = p.at(-1), start = p[0];
  const outlinePts = [...L, ...cap(end, atan2(N.at(-1)[1], N.at(-1)[0])), ...Q.reverse(), ...cap(start, atan2(-N[0][1], -N[0][0]))];
  return { d: fit(outlinePts, { closed: true, tolerance: 0.3 }), points: outlinePts };
}

/** The hinge between two ends, for two rods of length l1 and l2: a desk lamp, a crane, a tripod, an elbow, a knee. bend 1 or -1 picks the side. Returns [[x, y]]. */
export function joint(a, b, l1, l2, bend = 1) {
  const d = clamp(hypot(b[0] - a[0], b[1] - a[1]), abs(l1 - l2) + 1e-6, l1 + l2 - 1e-6), t = atan2(b[1] - a[1], b[0] - a[0]);
  const k = t + bend * acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [[a[0] + cos(k) * l1, a[1] + sin(k) * l1]];
}

/**
 * Marks that wrap a round form: tapered strokes that bow with it, like the hoops of a barrel, the turns of a rope,
 * the rings of a trunk or the stripes of a coat. Returns an array of path data. Clip them to the form.
 *   count, width      width is a share of the gap between two marks, 0 to 1
 *   bow               how round the form looks, 0 flat to 1; negative when it turns away
 *   cover             [from, to] across the form, -1 to 1: [-1, 0.3] starts at one edge and fades past the middle
 */
export function bands(points, radii, { count = 6, width = 0.4, bow = 0.5, cover = [-1, 0.5], from = 0.08, to = 0.95, jitter = 0.35, seed = 1 } = {}) {
  const p = along(points.map((q, i) => [q[0], q[1], Array.isArray(radii) ? radii[i] : radii]), { per: 24 }), N = normals(p), r = rng(seed), n = p.length - 1;
  let length = 0;
  for (let i = 1; i <= n; i++) length += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const gap = (length * (to - from)) / count;
  return Array.from({ length: count }, (_, i) => {
    const t = clamp(from + ((i + 0.5 + (r() - 0.5) * jitter) / count) * (to - from)), k = clamp(round(t * n), 1, n - 1);
    const [x, y, rad] = p[k], [nx, ny] = N[k], tx = ny, ty = -nx;
    const a = cover[0], b = lerp(cover[0], cover[1], 1 - r() * jitter);
    const pts = [0, 0.25, 0.5, 0.75, 1].map((s) => {
      const v = lerp(a, b, s) * 1.04, lean = bow * rad * 0.55 * (sqrt(max(0, 1 - v * v * 0.9)) - 0.5) + (r() - 0.5) * gap * 0.12;
      return [x + nx * v * rad + tx * lean, y + ny * v * rad + ty * lean];
    });
    return brush(pts, gap * width * lerp(1, 0.6 + r() * 0.8, jitter), { taper: [0, 0.75], wobble: 0.35, seed: seed * 31 + i });
  });
}

/**
 * Break the edge of a form into tufts. Put it under or over the shape, in the same colour.
 *   points   the part of the outline that is rough (grass, thatch, fringe, fur), in order (outward is to the left of travel, or set side: -1)
 *   lean     where the tips point along the edge, -1 to 1
 */
export function tuftEdge(points, { length = 7, every = 6, lean = 0.5, side = 1, jitter = 0.5, seed = 1 } = {}) {
  const p = along(points, { per: 12 }), N = normals(p), r = rng(seed);
  const tips = [[...p[0], "sharp"]];
  let run = 0, next = every * (0.6 + r() * 0.6), a = 0;
  for (let i = 1; i < p.length; i++) {
    run += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (run < next && i < p.length - 1) continue;
    const m = (a + i) >> 1, [nx, ny] = [-N[m][0] * side, -N[m][1] * side], tx = -N[m][1], ty = N[m][0];
    const h = length * (1 - jitter * r()) * min(1, (i / p.length) * 6, (1 - m / p.length) * 6), s = lean + (r() - 0.5) * 0.5;
    const tip = [p[i][0] * 0.4 + p[m][0] * 0.6 + nx * h - tx * -s * h, p[i][1] * 0.4 + p[m][1] * 0.6 + ny * h - ty * -s * h];
    tips.push([lerp(p[a][0], tip[0], 0.5) + nx * h * 0.22, lerp(p[a][1], tip[1], 0.5) + ny * h * 0.22], [...tip, "sharp"], [...p[i], "sharp"]);
    run = 0; next = every * (0.6 + r() * 0.8); a = i;
  }
  // The root runs a little way inside the form, so no gap opens between the coat and the body.
  const root = p.map((q, i) => [q[0] + N[i][0] * side * length * 0.5, q[1] + N[i][1] * side * length * 0.5]);
  return contour([...tips, ...root.filter((_, i) => i % 6 === 3).reverse()]);
}

/** Is a point inside a closed line of points? */
export function inside([x, y], points) {
  let c = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  }
  return c;
}

/**
 * Short strokes that follow the form: hair, grass, wood, brushed paint, hatching. Returns one path.
 *   flow(x, y)     direction in radians at a point
 *   amount(x, y)   0 to 1, how likely a stroke is there: gather them in the shadow, not everywhere
 */
export function strokes(area, { spacing = 9, length = 10, width = 1.4, flow = () => PI / 2, amount = () => 0.6, seed = 1 } = {}) {
  const xs = area.map((p) => p[0]), ys = area.map((p) => p[1]), r = rng(seed);
  let d = "", row = 0;
  for (let y = min(...ys); y < max(...ys); y += spacing * 0.86, row++)
    for (let x = min(...xs) + (row % 2) * spacing * 0.5; x < max(...xs); x += spacing) {
      const q = [x + (r() - 0.5) * spacing * 0.9, y + (r() - 0.5) * spacing * 0.9], keep = r();
      if (keep > amount(...q) || !inside(q, area)) continue;
      const a = flow(...q) + (r() - 0.5) * 0.35, l = length * (0.6 + r() * 0.7), b = (r() - 0.5) * 0.5;
      const m = [q[0] + cos(a + b) * l * 0.5, q[1] + sin(a + b) * l * 0.5], e = [q[0] + cos(a) * l, q[1] + sin(a) * l];
      const nx = -sin(a) * width * 0.5, ny = cos(a) * width * 0.5;
      d += `M${R(q[0])} ${R(q[1])}Q${R(m[0] + nx)} ${R(m[1] + ny)} ${R(e[0])} ${R(e[1])}Q${R(m[0] - nx)} ${R(m[1] - ny)} ${R(q[0])} ${R(q[1])}Z`;
    }
  return d;
}

// ---- markup ------------------------------------------------------------------------------------

/**
 * A filled form with a lit side and a shadow side that have shapes of their own, clipped to it.
 *   id       unique on the page; start every id of a drawing with the same short prefix
 *   light    direction toward the light, [x, y]
 *   depth    width of the shadow crescent, in units: about a fifth of the form's thickness
 *   soft     blur of the shadow edge: 0 is cut paper, depth / 2 is round and soft
 *   inner    markup drawn between the base colour and the shadow, clipped: markings, texture
 */
export function shape(id, d, fill, { light = [-1, -1], depth = 8, soft = 0, shade = tone(fill, -0.42), shine = tone(fill, 0.4), shadeOpacity = 0.75, shineOpacity = 0.6, inner = "" } = {}) {
  const l = hypot(...light) || 1, x = light[0] / l, y = light[1] / l, big = "M-9999-9999H9999V9999H-9999Z";
  const blur = soft ? ` filter="url(#${id}-b)"` : "";
  const crescent = (dx, dy, color, o) => `<g transform="translate(${R(dx)} ${R(dy)})"${blur}><path d="${big}${d}" fill="${color}" fill-opacity="${o}" fill-rule="evenodd"/></g>`;
  return `<g id="${id}"><defs><clipPath id="${id}-c"><path d="${d}"/></clipPath>${soft ? `<filter id="${id}-b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${soft}"/></filter>` : ""}</defs>` +
    `<path d="${d}" fill="${fill}"/><g clip-path="url(#${id}-c)">${inner}${shadeOpacity ? crescent(x * depth, y * depth, shade, shadeOpacity) : ""}${shineOpacity ? crescent(-x * depth * 0.3, -y * depth * 0.3, shine, shineOpacity) : ""}</g></g>`;
}

/** A paper or pigment grain for a whole group: put filter="url(#id)" on it. amount 0 to 1. Costs paint time, so use it once per drawing, never on something that moves. */
export const grain = (id, { amount = 0.18, size = 1.1, seed = 3 } = {}) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${size}" numOctaves="2" seed="${seed}" result="n"/>` +
  `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.07  0 0 0 0 0.09  0 0 0 ${(amount * 1.6).toFixed(2)} ${(-amount * 0.62).toFixed(2)}" result="g"/>` +
  `<feComposite in="g" in2="SourceAlpha" operator="in" result="c"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="c"/></feMerge></filter>`;

export const svg = ({ box = [0, 0, 480, 360], title = "", defs = "", body }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}"${title ? ` role="img" aria-label="${title.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : ' aria-hidden="true"'}>${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;

/** Closed lines where a grid of values crosses a level, inside being the higher side. Cell size 1. Used by form-to-svg.js. */
export function isolines(grid, w, h, level) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1e3 : grid[x + y * w]) - level;
  const next = new Map(), key = (x, y, v) => (x + 2) * 2 + v + (y + 2) * (w + 4) * 2, pos = new Map();
  const cross = (x, y, v) => { // the crossing on the edge that starts at (x, y): v 0 goes right, 1 goes down
    const k = key(x, y, v);
    if (!pos.has(k)) { const a = at(x, y), b = at(x + 1 - v, y + v), t = clamp(a / (a - b), 0.001, 0.999); pos.set(k, v ? [x, y + t] : [x + t, y]); }
    return k;
  };
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = at(x, y) > 0, b = at(x + 1, y) > 0, c = at(x + 1, y + 1) > 0, d = at(x, y + 1) > 0;
    const m = a | (b << 1) | (c << 2) | (d << 3);
    if (!m || m === 15) continue;
    const T = () => cross(x, y, 0), Rt = () => cross(x + 1, y, 1), B = () => cross(x, y + 1, 0), L = () => cross(x, y, 1);
    const go = (p, q) => next.set(p, q); // each step keeps the inside on its right
    if (m === 1) go(L(), T()); else if (m === 2) go(T(), Rt()); else if (m === 3) go(L(), Rt()); else if (m === 4) go(Rt(), B());
    else if (m === 6) go(T(), B()); else if (m === 7) go(L(), B()); else if (m === 8) go(B(), L()); else if (m === 9) go(B(), T());
    else if (m === 11) go(B(), Rt()); else if (m === 12) go(Rt(), L()); else if (m === 13) go(Rt(), T()); else if (m === 14) go(T(), L());
    else if (m === 5) { go(L(), T()); go(Rt(), B()); } else { go(T(), Rt()); go(B(), L()); }
  }
  const loops = [];
  while (next.size) {
    const [start] = next.keys(), loop = [];
    for (let k = start; next.has(k); ) { loop.push(pos.get(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

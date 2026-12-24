#!/usr/bin/env node
/*
 * asset-sheet.mjs: look at one generated asset alone, before it goes on a page.
 *
 * Purpose: a page hides a weak drawing behind type, colour and motion, and a page score
 * averages it away. This renders the asset by itself in the conditions that expose it,
 * in one image, and measures what the eye tends to miss. The method and the
 * scoring are in references/asset-craft.md.
 *
 * Usage (run from the project root, where Playwright is installed, and three for 3D):
 *   node <skill-dir>/scripts/asset-sheet.mjs <asset.svg | asset.js> [more.svg ...] [flags]
 *
 * An SVG gives: the art, the same at its page size, in grey, blurred, as a silhouette, on
 * the opposite ground, at 64 and 32 px, and each --zoom region redrawn from the vector.
 * Several SVGs give one row of art and one row of silhouettes: do they look like one set?
 *
 * A JS module gives a 3D sheet: four sides, clay, silhouette, low light, small sizes, and
 * close-ups. The module's default export builds the object with the project's three:
 *   export default async function ({ THREE, detail }) {
 *     return { object, ground: 0, key: [-0.6, 0.8, 0.5], focus: { face: [0, 1.2, 0.4, 0.3] } };
 *   }
 *   object   any Object3D. ground: floor height, or leave it out for none.
 *   focus    close-ups: a name, then [x, y, z, radius]. Give the face, a joint and an edge.
 *   front    [x, z] the object faces; the default is [0, 1].
 *   studio   options for recipes/studio.js. clay(on) is an optional hook for objects that
 *            bend in their own vertex shader, which a plain clay material would undo.
 *
 * Flags:
 *   --out=<file.png>     default ./screenshots/assets/<name>.png
 *   --ground=<css color> page ground behind the asset (default #e9e6e0)
 *   --zoom=name:x,y,w,h;name:x,y,w,h   SVG regions, in viewBox units
 *   --size=480           SVG: width on the page, in px
 *   --hero=900           3D: height on the page, in px, for the facet measurement
 *   --detail=110         3D: passed to the module
 *   --cell=440           cell size in px
 *   --json               print the measurements as JSON
 *
 * Exit codes: 0 rendered, no warnings. 1 rendered, with warnings. 3 setup error.
 * A warning is something to look at, not a verdict. Opens nothing; prints the output path.
 */

import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => {
  const i = a.indexOf("=");
  return i < 0 ? [a.slice(2), "true"] : [a.slice(2, i), a.slice(i + 1)];
}));
const inputs = args.filter((a) => !a.startsWith("--")).map((a) => resolve(a));
const die = (msg) => { console.error(`asset-sheet: ${msg}`); process.exit(3); };
const KNOWN = ["out", "ground", "zoom", "size", "hero", "detail", "cell", "json"];
for (const k of Object.keys(flags)) if (!KNOWN.includes(k)) die(`unknown flag --${k}`);
const num = (k, d) => { const v = flags[k] === undefined ? d : Number(flags[k]); if (!(v > 0)) die(`--${k} must be a positive number`); return v; };
const SIZE = num("size", 480), HERO = num("hero", 900), DETAIL = num("detail", 110), CELL = num("cell", 440);
const GROUND = flags.ground ?? "#e9e6e0";
for (const k of ["ground", "out", "zoom"]) if (flags[k] === "true" || flags[k] === "") die(`--${k} needs a value`);
if (!inputs.length) die("usage: node <skill-dir>/scripts/asset-sheet.mjs <asset.svg | asset.js> [more.svg ...] [--zoom=...] [--ground=...]");
for (const f of inputs) if (!existsSync(f)) die(`not found: ${f}`);
const isSvg = inputs.every((f) => extname(f).toLowerCase() === ".svg");
if (!isSvg && (inputs.length > 1 || ![".js", ".mjs"].includes(extname(inputs[0])))) die("pass one .js module, or one or more .svg files");
if (flags.zoom && (!isSvg || inputs.length > 1)) die("--zoom works with one .svg. For 3D, return focus from the module; for a set, run each drawing on its own");
const out = resolve(flags.out ?? join("screenshots", "assets", `${basename(inputs[0], extname(inputs[0]))}.png`));

async function loadPlaywright() {
  try { return createRequire(join(process.cwd(), "package.json"))("playwright"); } catch { /* not in the project */ }
  try { return await import("playwright"); } catch { return null; }
}
const playwright = await loadPlaywright();
if (!playwright) die("Playwright is not installed here. Run from the project root: npm i -D playwright && npx playwright install chromium");

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const warnings = [], notes = [];
const few = (list) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");
const CSS = `body{margin:0;padding:12px;background:#1b1b1d;color:#d8d6d2;font:500 13px/1.3 system-ui,sans-serif;width:max-content}
  .g{display:grid;gap:10px;margin-bottom:10px}.c{position:relative}.v{display:grid;place-items:center;overflow:hidden}
  .l{padding:5px 2px 0}img{display:block}`;
const cell = (label, inner, style = "") => `<div class="c"><div class="v" style="width:${CELL}px;height:${CELL}px;background:${esc(GROUND)};${style}">${inner}</div><div class="l">${esc(label)}</div></div>`;
const grid = (cells, cols = 4) => `<div class="g" style="grid-template-columns:repeat(${cols},${CELL}px)">${cells.join("")}</div>`;

// ---- SVG --------------------------------------------------------------------

function readSvg(src, file) {
  const root = /<svg\b[^>]*>/i.exec(src)?.[0];
  if (!root) die(`${file} has no <svg> element`);
  const vb = /viewBox\s*=\s*["']([^"']+)["']/i.exec(root)?.[1].trim().split(/[\s,]+/).map(Number);
  const attr = (k) => parseFloat(new RegExp(`\\s${k}\\s*=\\s*["']([\\d.]+)`, "i").exec(root)?.[1]);
  const box = vb?.length === 4 ? vb : [0, 0, attr("width") || 300, attr("height") || 150];
  if (box.length !== 4 || box.some((v) => !Number.isFinite(v)) || !(box[2] > 0 && box[3] > 0)) die(`${file} has an unusable viewBox`);
  if (!vb) warnings.push(`${basename(file)}: no viewBox, so it cannot scale`);
  return { src, box, name: basename(file) };
}
function lintSvg({ src, name }) {
  const count = (t) => (src.match(new RegExp(`<${t}[\\s>/]`, "g")) ?? []).length;
  const paths = count("path"), basic = count("circle") + count("ellipse") + count("rect") + count("polygon");
  const colors = new Set([...src.matchAll(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?(#[0-9a-f]{3,8})/gi)].map((m) => m[1].toLowerCase()));
  const strokes = [...src.matchAll(/stroke-width\s*[=:]\s*["']?([\d.]+)/g)].map((m) => m[1]);
  const kinds = new Set(strokes);
  const ids = [...src.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]);
  notes.push(`${name}: ${paths} paths, ${basic} basic shapes, ${colors.size} colours, ${strokes.length} strokes in ${kinds.size} width(s), ${(src.length / 1024).toFixed(1)} KB`);
  if (basic > 8 && basic > paths) warnings.push(`${name}: more circles, ellipses and boxes (${basic}) than drawn paths (${paths}). Unless the written style is geometric, draw the contours`);
  if (strokes.length > 12 && kinds.size === 1) warnings.push(`${name}: ${strokes.length} strokes share one width. If this is not a monoline style, taper them (brush in recipes/svg-kit.js)`);
  if (/<(text|foreignObject|image|script)\b/i.test(src)) warnings.push(`${name}: contains text, an image, a script or foreignObject; check it is meant`);
  if (ids.length !== new Set(ids).size) warnings.push(`${name}: duplicate ids`);
  const plain = ids.filter((i) => !/[-_\d]/.test(i));
  if (plain.length) notes.push(`${name}: ids without a prefix (${plain.slice(0, 5).join(", ")}) collide when two drawings are inlined on one page`);
  if (src.length > 250_000) warnings.push(`${name}: ${(src.length / 1024).toFixed(0)} KB is heavy for one drawing`);
}
const uri = (s) => `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;
// The same drawing with another viewBox and size, so a zoom is redrawn, not enlarged.
function crop(svg, [x, y, w, h], width, height) {
  const root = /<svg\b[^>]*>/i.exec(svg.src)[0];
  let next = root.replace(/\s(viewBox|width|height|preserveAspectRatio)\s*=\s*("[^"]*"|'[^']*')/gi, "");
  if (!/xmlns\s*=/.test(next)) next = next.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  next = next.replace(/<svg/i, `<svg viewBox="${x} ${y} ${w} ${h}" width="${width}" height="${height}"`);
  return uri(svg.src.replace(root, next));
}
// A full-size background would turn the whole silhouette black, so it is left out of that cell.
const bare = (s) => ({ ...s, src: s.src.replace(/<rect\b[^>]*\/>/gi, (r) => {
  const covers = (k, size) => { const v = new RegExp(`\\s${k}\\s*=\\s*["']([\\d.]+)(%?)`, "i").exec(r); return v && (v[2] ? +v[1] >= 100 : +v[1] >= size); };
  return covers("width", s.box[2]) && covers("height", s.box[3]) ? "" : r;
}) });
function svgSheet(svgs) {
  const fit = (s, max) => { const k = Math.min(max / s.box[2], max / s.box[3]); return [Math.round(s.box[2] * k), Math.round(s.box[3] * k)]; };
  const img = (s, max, style = "") => { const [w, h] = fit(s, max); return `<img alt="" src="${crop(s, s.box, w, h)}" width="${w}" height="${h}" style="${style}">`; };
  const big = CELL - 24;
  if (svgs.length > 1) {
    const cols = Math.min(svgs.length, 5);
    return grid(svgs.map((s) => cell(s.name, img(s, big))), cols) + grid(svgs.map((s) => cell("silhouette", img(bare(s), big, "filter:brightness(0)"))), cols);
  }
  const s = svgs[0];
  const small = (n) => `<span style="margin:14px">${img(s, n)}</span>`;
  const cells = [
    cell("art", img(s, big)),
    cell(`page size, ${SIZE} px wide`, `<img alt="" src="${crop(s, s.box, SIZE, Math.round((SIZE * s.box[3]) / s.box[2]))}" style="max-width:none">`),
    cell("grey: do the big shapes still separate?", img(s, big, "filter:grayscale(1)")),
    cell("blurred: one clear mass?", img(s, big, "filter:blur(9px)")),
    cell("silhouette: is it distinct?", img(bare(s), big, "filter:brightness(0)")),
    cell("opposite ground", img(s, big), `background:color-mix(in oklab, ${esc(GROUND)} 12%, #141414)`),
    cell("128, 64 and 32 px", `<div style="display:flex;align-items:center">${small(128)}${small(64)}${small(32)}</div>`),
  ];
  const zooms = (flags.zoom ?? "").split(";").filter(Boolean).map((z) => {
    const [name, r] = z.split(":");
    const b = (r ?? "").split(",").map(Number);
    if (b.length !== 4 || b.some((v) => !Number.isFinite(v)) || !(b[2] > 0 && b[3] > 0)) die(`--zoom needs name:x,y,w,h (got "${z}")`);
    const k = Math.min(CELL / b[2], CELL / b[3]);
    return cell(`zoom: ${name}`, `<img alt="" src="${crop(s, b, Math.round(b[2] * k), Math.round(b[3] * k))}">`);
  });
  if (!zooms.length) notes.push("no --zoom regions: faces, hands, joints and overlaps are where drawings fail, so zoom on them before you score");
  return grid([...cells, ...zooms]);
}

// ---- 3D ---------------------------------------------------------------------

const PAGE_3D = (file, cfg) => `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
<script type="importmap">{"imports":{"three":"/@root/node_modules/three/build/three.module.js","three/addons/":"/@root/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { createStudio } from "/@skill/recipes/studio.js";
const cfg = ${JSON.stringify(cfg)};
const run = async () => {
  const t0 = performance.now();
  const build = (await import(${JSON.stringify(file)})).default; // loaded here, so a broken module reports its error at once
  if (typeof build !== "function") throw new Error("the module needs a default export: export default async function ({ THREE, detail }) { return { object } }");
  const a = await build({ THREE, detail: cfg.detail });
  if (!a?.object?.isObject3D) throw new Error("the module must return { object }, with an Object3D from the THREE it was given");
  const buildMs = Math.round(performance.now() - t0);
  const object = a.object;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(cfg.ground);
  object.updateMatrixWorld(true);
  object.traverse((m) => { if (m.isMesh) { m.castShadow = m.name !== "fur"; m.receiveShadow = true; } });
  scene.add(object);
  // Fit by vertices, not by the box: a box leaves a thin object small in its cell.
  const pts = [], v = new THREE.Vector3();
  object.traverse((m) => {
    if (!m.isMesh || m.name === "fur") return;
    const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 1500));
    const copies = m.isInstancedMesh ? m.count : 1, im = new THREE.Matrix4();
    for (let c = 0; c < copies; c += Math.max(1, Math.floor(copies / 200))) {
      if (m.isInstancedMesh) m.getMatrixAt(c, im);
      for (let i = 0; i < p.count; i += step * (copies > 1 ? 8 : 1)) {
        v.fromBufferAttribute(p, i);
        if (m.isInstancedMesh) v.applyMatrix4(im);
        pts.push(v.clone().applyMatrix4(m.matrixWorld));
      }
    }
  });
  if (!pts.length) throw new Error("the object has no meshes to show");
  if (pts.some((p) => !Number.isFinite(p.x + p.y + p.z))) throw new Error("the object has vertices that are not numbers (NaN)");
  const box = new THREE.Box3().setFromPoints(pts), center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(...pts.map((p) => p.distanceTo(center)));
  const studio = createStudio(THREE, renderer, scene, { center: center.toArray(), radius: radius * 1.35, ground: a.ground ?? null, key: a.key ?? [-0.6, 0.85, 0.55], ...a.studio });
  studio.contact();
  const camera = new THREE.PerspectiveCamera(26, 1, radius * 0.05, radius * 40);
  const [fx, fz] = a.front ?? [0, 1], facing = Math.atan2(fx, fz);
  const look = (turn, up) => {
    const yaw = facing + turn, dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
    let dist = radius * 5;
    for (let n = 0; n < 6; n++) { // move until the widest vertex sits at 88% of the frame
      camera.position.copy(center).addScaledVector(dir, dist);
      camera.lookAt(center); camera.updateMatrixWorld();
      let far = 0;
      for (const p of pts) { v.copy(p).project(camera); far = Math.max(far, Math.abs(v.x), Math.abs(v.y)); }
      dist *= far / 0.88;
    }
    camera.position.copy(center).addScaledVector(dir, dist); camera.lookAt(center); camera.updateMatrixWorld();
  };
  const close = ([x, y, z, r], turn = 0.45, up = 0.16) => {
    const yaw = facing + turn, t = new THREE.Vector3(x, y, z), d = r / Math.tan((13 * Math.PI) / 180);
    camera.position.set(x + Math.sin(yaw) * Math.cos(up) * d, y + Math.sin(up) * d, z + Math.cos(yaw) * Math.cos(up) * d);
    camera.lookAt(t); camera.updateMatrixWorld();
  };
  const shoot = (px, ratio = 2) => {
    renderer.setPixelRatio(ratio); renderer.setSize(px, px);
    camera.near = camera.position.distanceTo(center) * 0.02; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL("image/png");
  };
  const cells = [], add = (label, src, px = cfg.cell) => cells.push({ label, src, px });
  const HALF = 0.6;
  look(HALF, 0.2); add("three quarters", shoot(cfg.cell));
  const drawn = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  look(0, 0.1); add("front", shoot(cfg.cell));
  look(Math.PI / 2, 0.1); add("side", shoot(cfg.cell));
  look(Math.PI + HALF, 0.25); add("back", shoot(cfg.cell));

  // Clay: one grey, so only the form speaks.
  const saved = new Map(), clay = new THREE.MeshStandardMaterial({ color: "#a9a5a0", roughness: 0.9, side: THREE.DoubleSide });
  // A printed label is a see-through card: without its texture it would be a solid rectangle.
  const label = (m) => [m.material].flat().every((q) => (q.transparent || q.alphaTest > 0) && (q.map || q.alphaMap));
  const labels = []; object.traverse((m) => { if (m.isMesh && m.visible && label(m)) labels.push(m); });
  const swap = (on) => {
    labels.forEach((m) => (m.visible = !on));
    if (a.clay) a.clay(on);
    object.traverse((m) => {
      if (!m.isMesh) return;
      if (m.name === "fur") { m.visible = !on; return; }
      if (a.clay) return;
      if (on) { saved.set(m, m.material); m.material = clay; } else m.material = saved.get(m);
    });
  };
  swap(true); scene.environmentIntensity *= 0.6; studio.back.visible = false;
  look(HALF, 0.2); add("clay, key light: does the form read?", shoot(cfg.cell));
  swap(false); studio.back.visible = true;

  // Silhouette: every light off.
  const env = scene.environment, floorOn = studio.floor?.visible, bg = scene.background;
  const lights = []; scene.traverse((l) => { if (l.isLight) lights.push([l, l.intensity]); });
  scene.environment = null; lights.forEach(([l]) => (l.intensity = 0)); if (studio.floor) studio.floor.visible = false;
  scene.background = new THREE.Color("#ffffff");
  // Unlit and glowing materials stay bright without lights, so everything is painted black. Fur keeps its own, for its outline.
  const black = new THREE.MeshBasicMaterial({ color: "#000000", side: THREE.DoubleSide }), worn = new Map();
  if (!a.clay) object.traverse((m) => { if (m.isMesh && m.name !== "fur") { worn.set(m, m.material); m.material = black; } });
  labels.forEach((m) => (m.visible = false));
  add("silhouette: is it distinct?", shoot(cfg.cell)); cells.at(-1).css = "filter:grayscale(1) contrast(60)";
  worn.forEach((mat, m) => (m.material = mat)); labels.forEach((m) => (m.visible = true));
  scene.environment = env; lights.forEach(([l, i]) => (l.intensity = i)); if (studio.floor) studio.floor.visible = floorOn;
  scene.background = bg;

  // Low light across the surface: grain, seams and facets show here first.
  const c = Math.cos(facing + HALF), s = Math.sin(facing + HALF);
  studio.setKey([-c + s * 0.12, 0.16, s + c * 0.12]); scene.environmentIntensity *= 0.35; studio.sky.intensity *= 0.5;
  add("low side light: is the surface alive, or plastic?", shoot(cfg.cell));
  studio.setKey(a.key ?? a.studio?.key ?? [-0.6, 0.85, 0.55]);
  add("128, 64 and 32 px", null);
  for (const px of [128, 64, 32]) cells.at(-1)["s" + px] = shoot(px, 1);

  const focus = Object.entries(a.focus ?? {});
  for (const [name, f] of focus) { close(f, f[4] ?? 0.45, f[5] ?? 0.16); add("close: " + name, shoot(cfg.cell)); }

  // Facets: how far a flat edge strays from the curve it stands for, in page pixels.
  let worst = 0, over = 0, edges = 0, tris = 0, verts = 0, flat = 0, meshes = 0;
  look(HALF, 0.2); renderer.setSize(cfg.hero, cfg.hero); camera.updateProjectionMatrix();
  const errs = [], builds = [], inside = [], stepped = [], streaked = [], perUnit = cfg.hero / 2 / (camera.position.distanceTo(center) * Math.tan((13 * Math.PI) / 180));
  object.traverse((m) => {
    if (!m.isMesh || m.name === "fur") return;
    if (m.geometry.userData.form) builds.push({ name: m.name || "mesh " + (meshes + 1), ...m.geometry.userData.form });
    const g = m.geometry, p = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : p.count;
    meshes++; tris += (n / 3) * (m.isInstancedMesh ? m.count : 1); verts += p.count;
    const ms = [m.material].flat();
    if (ms.every((q) => !q.map && !q.normalMap && !q.bumpMap && !q.roughnessMap && !q.userData.uniforms && !q.isMeshBasicMaterial && !g.attributes.color)) flat++;
    if (a.clay || m.isInstancedMesh || n > 1.5e6) return;
    const key = new Map(), ids = new Uint32Array(p.count), P = [];
    for (let i = 0; i < p.count; i++) { // weld by position, so split normals do not hide an edge
      v.fromBufferAttribute(p, i);
      const k = v.x.toFixed(5) + "," + v.y.toFixed(5) + "," + v.z.toFixed(5);
      if (!key.has(k)) { key.set(k, P.length); P.push(v.clone().applyMatrix4(m.matrixWorld)); }
      ids[i] = key.get(k);
    }
    // Volume from the middle of the mesh: below zero, its faces point inward and the renderer hides them.
    const mid = new THREE.Box3().setFromPoints(P).getCenter(new THREE.Vector3()), size = Math.max(...P.map((q) => q.distanceTo(mid))) || 1;
    let volume = 0;
    const u = new THREE.Vector3(), w = new THREE.Vector3(), z = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) { const at = (k) => P[ids[ix ? ix[i + k] : i + k]]; volume += u.subVectors(at(0), mid).dot(w.subVectors(at(1), mid).cross(z.subVectors(at(2), mid))) / 6; }
    if (m.matrixWorld.determinant() > 0 && volume < -1e-3 * size ** 3 && ms.every((q) => q.side === THREE.FrontSide)) inside.push(m.name || "mesh " + meshes);
    // Shading: on a gentle curve, the faces on both sides of an edge should share a normal there. If not, it shows as bands.
    const nor = g.attributes.normal, flatShaded = ms.some((q) => q.flatShading), na = new THREE.Vector3(), nb = new THREE.Vector3(), back3 = new THREE.Matrix4();
    let curved = 0, split = 0, level = 0, bent = 0;
    const seen = new Map(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((k) => ids[ix ? ix[i + k] : i + k]);
      const nn = e1.subVectors(P[t[1]], P[t[0]]).cross(e2.subVectors(P[t[2]], P[t[0]]));
      if (nn.lengthSq() < 1e-16) continue;
      const twice = nn.length(), N = nn.clone().normalize();
      for (let k = 0; k < 3; k++) {
        const x = t[k], y = t[(k + 1) % 3], id = x < y ? x * 4294967 + y : y * 4294967 + x, o = seen.get(id);
        const wide = twice / (P[x].distanceTo(P[y]) || 1); // across the edge: a long thin facet is judged by its width
        const corner = (q) => (ix ? ix[i + q] : i + q), cx = x < y ? corner(k) : corner((k + 1) % 3);
        if (!o) { seen.set(id, [N, wide, cx]); continue; }
        const ang = Math.acos(Math.min(1, Math.max(-1, N.dot(o[0]))));
        if (ang > 0.7) continue; // a crease someone meant
        if (ang < 0.002 && nor && Math.min(wide, o[1]) * perUnit > 6) { level++; if (nn.copy(N).transformDirection(back3.copy(m.matrixWorld).invert()).angleTo(na.fromBufferAttribute(nor, cx)) > 0.15) bent++; }
        const across = Math.min(wide, o[1]); // the narrower one: a flat panel beside a bevel is not a facet
        errs.push([across * ang / 8, P[x]]);
        if (ang > 0.03 && ang < 0.5 && across * perUnit > 1) { curved++; if (flatShaded || (nor && na.fromBufferAttribute(nor, cx).angleTo(nb.fromBufferAttribute(nor, o[2])) > ang * 0.5)) split++; }
      }
    }
    if (!g.userData.form && bent > 2 && bent > level * 0.15) streaked.push(m.name || "mesh " + meshes);
    if (curved > 40 && split > curved * 0.3) stepped.push(m.name || "mesh " + meshes);
  });
  const near995 = (list) => { const s = list.map((q) => q[0]).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length * 0.995)] : 0; };
  worst = near995(errs) * perUnit;
  // In a close-up, the frame is two radii wide, so the same edge is drawn much larger.
  const closeFacets = focus.map(([name, [x, y, z, r]]) => { const at = new THREE.Vector3(x, y, z); return [name, +(near995(errs.filter((q) => q[1].distanceTo(at) < r)) * (cfg.cell / 2 / r)).toFixed(2)]; });
  return { cells, stats: { buildMs, meshes, vertices: verts, triangles: Math.round(tris), drawCalls: drawn.calls, trianglesDrawn: drawn.triangles, facetPx: +worst.toFixed(2), flatMaterials: flat, focus: focus.length, builds, inside, stepped, streaked, closeFacets } };
};
run().then((r) => (window.__sheet = r), (e) => (window.__sheet = { error: String(e?.stack ?? e) }));
</script>`;

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
async function sheet3d(browser) {
  const root = process.cwd(), skill = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const file = inputs[0];
  const inside = !relative(root, file).startsWith("..") && !/^[a-z]:/i.test(relative(root, file));
  if (!inside) die("the module must be inside the project folder you run this from");
  if (!existsSync(join(root, "node_modules/three/build/three.module.js"))) die("three is not installed here. Run from the project root: npm i three");
  const url = "/@root/" + relative(root, file).split(sep).map(encodeURIComponent).join("/");
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE_3D(url, { ground: GROUND, cell: CELL, hero: HERO, detail: DETAIL }));
    const base = path.startsWith("/@root/") ? root : path.startsWith("/@skill/") ? skill : null;
    const target = base && resolve(base, path.replace(/^\/@(root|skill)\//, ""));
    if (!target || !(target + sep).startsWith(base + sep)) return res.writeHead(404).end();
    try {
      const body = await readFile(target);
      res.writeHead(200, { "content-type": TYPES[extname(target)] ?? "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const page = await browser.newPage();
    const problems = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|swiftshader|GroupMarker/i.test(m.text())) problems.push(m.text().slice(0, 600)); });
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("requestfailed", (r) => problems.push(`not loaded: ${r.url()}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "commit" }); // a long build must not count as a slow load
    try { await page.waitForFunction(() => window.__sheet, null, { timeout: 240_000 }); } catch { die(`the module did not finish. ${problems.join("\n") || "No error was reported."}`); }
    const r = await page.evaluate(() => window.__sheet);
    for (const p of new Set(problems)) warnings.push(`console: ${p}`);
    if (r.error) die(`${r.error}\n${problems.join("\n")}`);
    const { stats } = r;
    notes.push(`${stats.meshes} mesh(es), ${stats.vertices} vertices, ${stats.triangles} triangles; ${stats.drawCalls} draw calls and ${stats.trianglesDrawn} triangles in one frame; built in ${stats.buildMs} ms`);
    notes.push(`facets: ${stats.facetPx} px off the true curve at ${HERO} px tall (visible from about 0.5)`);
    if (stats.facetPx > 0.5) warnings.push(`facets show at ${HERO} px (${stats.facetPx} px). Raise the segments or detail where the outline curves`);
    const rough = stats.closeFacets.filter(([, px]) => px > 0.5);
    if (rough.length) warnings.push(`facets show in the close-ups: ${rough.map(([name, px]) => `${name} (${px} px)`).join(", ")}. Raise the segments there if the page ever comes this close`);
    if (stats.stepped.length) warnings.push(`curves shaded in flat bands: ${few(stats.stepped)}. Pass the geometry through smoothEdges() from recipes/forms.js, unless the style is faceted on purpose`);
    if (stats.streaked.length) warnings.push(`flat panels with bent normals, which shade as streaks: ${few(stats.streaked)}. Use smoothEdges() from recipes/forms.js`);
    if (stats.flatMaterials) warnings.push(`${stats.flatMaterials} mesh(es) have one flat colour and one roughness. Fine for an eye or a wire, plastic on anything large (recipes/surface.js)`);
    if (stats.inside.length) warnings.push(`inside out, so they are invisible or show their far wall: ${few(stats.inside)}. Reverse the profile (a lathe runs from bottom to top) or the winding`);
    for (const q of stats.builds) {
      if (q.clipped) warnings.push(`${q.name}: the form leaves its bounds and is cut off there. Widen bounds`);
      if (q.open) warnings.push(`${q.name}: ${q.open} holes in the skin. A field is far from a true distance: multiply its result by 0.6 to 0.8`);
      if (q.thin > 60) warnings.push(`${q.name}: a wall near [${q.thinAt}] is thinner than two cells (${q.thin} points), so its edge tears into teeth. Look at it up close; thicken it, raise detail, or make that part its own mesh`);
    }
    if (!stats.focus) notes.push("no focus points: give the face, a joint and an edge as close-ups before you score");
    if (stats.trianglesDrawn > 900_000) warnings.push(`${stats.trianglesDrawn} triangles in one frame is too many for a phone; make a lighter tier`);
    const img = (src, w, css = "") => `<img alt="" src="${src}" width="${w}" height="${w}" style="${css}">`;
    return { stats, html: grid(r.cells.map((c) => cell(c.label, c.src ? img(c.src, CELL, c.css) : `<div style="display:flex;align-items:center;gap:20px">${img(c.s128, 128)}${img(c.s64, 64)}${img(c.s32, 32)}</div>`))) };
  } finally {
    server.close();
    server.closeAllConnections?.();
  }
}

// ---- run --------------------------------------------------------------------

let browser;
// The full Chromium can use the graphics card when headless; the small headless shell draws in software, many times slower.
const launch = { headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu", "--enable-unsafe-swiftshader"] };
try { browser = await playwright.chromium.launch({ ...launch, channel: "chromium" }).catch(() => playwright.chromium.launch(launch)); }
catch (e) { die(`browser launch failed: ${e.message}\nTry: npx playwright install chromium`); }
let stats = null;
try {
  let html;
  if (isSvg) {
    const svgs = await Promise.all(inputs.map(async (f) => readSvg(await readFile(f, "utf8"), f)));
    svgs.forEach(lintSvg);
    html = svgSheet(svgs);
  } else ({ html, stats } = await sheet3d(browser));
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${CSS}</style>${html}`, { waitUntil: "load" });
  const bad = await page.evaluate(async (color) => {
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    return CSS.supports("color", color) ? ([...document.images].some((i) => !i.naturalWidth) ? "image" : "") : "color";
  }, GROUND);
  if (bad === "color") throw new Error(`--ground=${GROUND} is not a CSS colour`);
  if (bad === "image") throw new Error("a drawing did not render. The SVG is probably malformed: open it in a browser to see the parse error");
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, await page.locator("body").screenshot());
} catch (e) {
  await browser.close().catch(() => {});
  die(e.message);
} finally {
  await browser.close().catch(() => {});
}
if (flags.json) console.log(JSON.stringify({ out, stats, warnings, notes }, null, 2));
else {
  for (const n of notes) console.log(`note: ${n}`);
  for (const w of warnings) console.log(`WARNING: ${w}`);
  console.log(`Wrote ${out}`);
}
process.exitCode = warnings.length ? 1 : 0;

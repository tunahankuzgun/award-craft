#!/usr/bin/env node
/**
 * check-evals.mjs: checks the eval fixtures in evals/ for shape and for names
 * that exist. Maintainer tool; CI runs it.
 *
 *   node dev/check-evals.mjs [skillDir=.]
 *
 * Exit codes: 0 pass, 1 one or more problems, 3 setup error.
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const dir = join(root, "evals");
if (!existsSync(dir)) {
  console.error(`check-evals: no evals/ in ${root}`);
  process.exit(3);
}

const SCRIPTS = new Set(readdirSync(join(root, "scripts")).filter((n) => n.endsWith(".mjs")).map((n) => n.replace(/\.mjs$/, "")));
const PROBES = new Set(["native-scroll", "keyboard-scroll", "no-overflow-390", "text-without-webgl", "no-canvas"]);
const SHAPES = new Set(["moment", "system", "sequence"]);
const ANSWER_KEYS = ["visitor", "action", "feeling", "purpose", "content", "subject", "hosting", "constraints"];
const problems = [];
const bad = (file, msg) => problems.push(`${file}: ${msg}`);

function load(file) {
  try {
    return JSON.parse(readFileSync(join(dir, file), "utf8"));
  } catch (e) {
    bad(file, `not valid JSON (${e.message})`);
    return null;
  }
}

// Triggers
const triggers = load("triggers.json");
if (triggers) {
  const cases = triggers.cases ?? [];
  if (cases.length < 10) bad("triggers.json", `${cases.length} cases; keep at least 10`);
  const seen = new Set();
  cases.forEach((c, i) => {
    if (typeof c.prompt !== "string" || !c.prompt.trim()) bad("triggers.json", `case ${i}: no prompt`);
    if (typeof c.load !== "boolean") bad("triggers.json", `case ${i}: load must be true or false`);
    if (!c.why) bad("triggers.json", `case ${i}: no why`);
    if (seen.has(c.prompt)) bad("triggers.json", `case ${i}: duplicate prompt`);
    seen.add(c.prompt);
  });
  const yes = cases.filter((c) => c.load).length;
  if (yes === 0 || yes === cases.length) bad("triggers.json", "needs both load: true and load: false cases");
}

// Scenarios
const scenarioDir = join(dir, "scenarios");
const files = existsSync(scenarioDir) ? readdirSync(scenarioDir).filter((n) => n.endsWith(".json")) : [];
if (files.length === 0) bad("scenarios/", "no scenario files");
const ids = new Set();
for (const f of files) {
  const s = load(join("scenarios", f));
  if (!s) continue;
  const where = `scenarios/${f}`;
  if (s.id !== f.replace(/\.json$/, "")) bad(where, `id "${s.id}" must match the file name`);
  if (ids.has(s.id)) bad(where, "duplicate id");
  ids.add(s.id);
  for (const k of ["title", "tests", "prompt"]) if (typeof s[k] !== "string" || !s[k].trim()) bad(where, `missing ${k}`);
  for (const k of ANSWER_KEYS) if (!s.ownerAnswers?.[k]) bad(where, `ownerAnswers.${k} is missing`);
  const e = s.expect ?? {};
  if (!e.design) bad(where, "expect.design is missing");
  else {
    const shape = e.design.shape;
    if (shape !== null && !(Array.isArray(shape) && shape.length && shape.every((x) => SHAPES.has(x))))
      bad(where, "expect.design.shape must be null or a list of moment, system, sequence");
    if (![true, false, null].includes(e.design.has3D)) bad(where, "expect.design.has3D must be true, false or null");
    if (!Array.isArray(e.design.sections) || e.design.sections.some((n) => !Number.isInteger(n) || n < 1 || n > 15))
      bad(where, "expect.design.sections must be a list of section numbers 1 to 15");
  }
  for (const n of e.scripts ?? []) if (!SCRIPTS.has(n)) bad(where, `expect.scripts names "${n}", which is not in scripts/`);
  if (!(e.scripts ?? []).includes("check-design")) bad(where, "expect.scripts must include check-design");
  for (const p of e.probes ?? []) if (!PROBES.has(p)) bad(where, `expect.probes names unknown probe "${p}"`);
  if (!Array.isArray(e.process) || e.process.length === 0) bad(where, "expect.process needs at least one item");
  if (!Array.isArray(e.mustNot) || e.mustNot.length === 0) bad(where, "expect.mustNot needs at least one item");
  // Expectations are properties, not looks.
  const looks = /\b(purple|indigo|neon|glassmorphism|gradient text|dark mode|navy)\b/i;
  for (const item of [...(e.process ?? []), ...(e.mustNot ?? [])])
    if (looks.test(item)) bad(where, `"${item.slice(0, 50)}…" describes a look; write a property instead`);
}

if (problems.length) {
  for (const p of problems) console.log(`  ${p}`);
  console.log(`\ncheck-evals: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`check-evals: pass (${triggers?.cases.length ?? 0} trigger cases, ${files.length} scenarios)`);

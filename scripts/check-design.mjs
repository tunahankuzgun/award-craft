#!/usr/bin/env node
/**
 * check-design.mjs: checks a project's DESIGN.md against the process in
 * SKILL.md. It reads text only; it does not judge taste.
 *
 *   node <skill-dir>/scripts/check-design.mjs [path=DESIGN.md] [--json] [--stage=concept|build|done]
 *
 * Stages (default: done):
 *   concept  sections 1 to 7: brief, purpose, concept, voice, motifs, story
 *            beats and shape, elements. Run before showing the concept.
 *   build    concept, plus tokens, stack and fallbacks (sections 8 to 10).
 *   done     everything, plus the anti-generic check and at least two
 *            critique rounds (sections 11 and 12). Run before delivery.
 *
 * What it checks, per section:
 *   - Every table row and every **Field:** line that is present has an answer.
 *   - Section 2 is one sentence, without three "and"s.
 *   - Section 3 names a concept object or system.
 *   - Section 5 has two or three motifs, each with where it appears.
 *   - Section 6 chooses a shape (moment, system or sequence; a system with a
 *     moment on top is allowed) and fills the block for that shape.
 *   - Section 7 gives every element a reason. If a 3D or WebGL row says the
 *     site has 3D (anything but "None", "No" or "N/A"), or the 3D look block has
 *     a visual contract, the block needs 3 to 6 contract statements, and
 *     section 10 says what happens with no WebGL.
 *   - In section 7, every row of the asset ledger has a role (main or supporting),
 *     a form brief and a route.
 *     At the done stage it also has two scores, written as "yours / theirs", and the
 *     lower is 8 or more for a main asset, 7 or more for a supporting one. "8 / none" passes with a warning: nobody else looked.
 *   - At the done stage, section 11 has every check the template lists,
 *     including the originality check, each with a result.
 *   - Section 12 logs at least two rounds with four scores each.
 *   - Sections 13 to 15 are checked only when they are filled in.
 *   - Italic template guidance left in place is reported as a warning.
 *   - [DRAFT …] and [TODO …] markers are counted, for the hand-over list.
 *
 * Exit codes: 0 no failures, 1 one or more failures, 3 setup error.
 * No dependencies. Node 18 or later.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args.filter((a) => a.startsWith("--")).map((a) => {
    const [k, v = "true"] = a.slice(2).split("=");
    return [k, v];
  }),
);
for (const k of Object.keys(flags)) {
  if (!["json", "stage"].includes(k)) {
    console.error(`check-design: unknown flag --${k}`);
    process.exit(3);
  }
}
if (flags.json !== undefined && !["true", "false"].includes(flags.json)) {
  console.error(`check-design: --json takes no value, or true or false (got ${flags.json})`);
  process.exit(3);
}
const asJson = flags.json === "true";
const stage = flags.stage ?? "done";
if (!["concept", "build", "done"].includes(stage)) {
  console.error(`check-design: --stage must be concept, build or done (got ${stage})`);
  process.exit(3);
}
const file = resolve(args.find((a) => !a.startsWith("--")) ?? "DESIGN.md");
if (!existsSync(file)) {
  console.error(`check-design: ${file} not found. Copy templates/DESIGN.md into the project first.`);
  process.exit(3);
}

const src = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const templatePath = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "DESIGN.md");
const template = existsSync(templatePath) ? readFileSync(templatePath, "utf8").replace(/\r\n/g, "\n") : "";

const results = [];
const report = (level, section, msg) => results.push({ level, section, msg });
const fail = (s, m) => report("fail", s, m);
const warn = (s, m) => report("warn", s, m);
const pass = (s, m) => report("pass", s, m);

// ---- parsing ------------------------------------------------------------

function splitSections(text) {
  const out = new Map();
  const re = /^## (\d+)\. (.+)$/gm;
  const heads = [...text.matchAll(re)];
  heads.forEach((m, i) => {
    const end = i + 1 < heads.length ? heads[i + 1].index : text.length;
    out.set(Number(m[1]), { title: m[2].trim(), body: text.slice(m.index + m[0].length, end) });
  });
  return out;
}

const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim());

// Tables in a section body: [{ header: [...], rows: [[...], ...] }]
function tables(body) {
  const out = [];
  const lines = body.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*\|/.test(lines[i]) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const header = cells(lines[i]);
      const rows = [];
      let j = i + 2;
      while (j < lines.length && /^\s*\|/.test(lines[j])) rows.push(cells(lines[j++]));
      out.push({ header, rows });
      i = j;
    }
  }
  return out;
}

// **Field:** value lines (also as list items).
function fields(body) {
  const out = new Map();
  // [ \t]* and not \s*: an empty field must not swallow the next line.
  for (const [k, v] of fieldList(body)) out.set(k, v);
  return out;
}
// The same, as a list, so a field that repeats (two moments, each with "What") keeps every value.
function fieldList(body) {
  return [...body.matchAll(/^(?:- )?\*\*([^*\n]+?):?\*\*:?[ \t]*(.*)$/gm)].map((m) => [m[1].replace(/:$/, "").trim(), m[2].trim()]);
}

const empty = (v) => !v || /^(_+|-|…|\.\.\.|moment \/ system \/ sequence|yes \/ no|keep \/ replace \/ remove)$/i.test(v.trim());
// Words that end in a period without ending a sentence: "St. Ives", "e.g. this".
const ABBREV = /(?:^|\s)(?:st|mt|dr|mr|mrs|ms|jr|sr|no|vs|etc|inc|ltd|co|ave|approx|e\.g|i\.e|[a-z])\.$/i;
function sentences(t) {
  const parts = t.replace(/\([^)]*\)/g, "").split(/(?<=[.!?])\s+(?=[A-Z"“])/);
  const out = [];
  for (const p of parts) {
    if (out.length && ABBREV.test(out[out.length - 1])) out[out.length - 1] += " " + p;
    else out.push(p);
  }
  return out.filter((s) => s.trim().length > 1);
}
// "No 3D" answers for the 3D row.
const NO_3D = /^(none|no|n\/?a|not (used|applicable|needed)|nothing)\b/i;
// The shapes a line chooses, ignoring negated mentions such as "not a system".
function chosenShapes(line) {
  const kept = line.toLowerCase().replace(/\b(?:not|no|never|rather than|instead of|without)\s+(?:(?:a|an|the|one|single|full)\s+)*(?:moment|system|sequence)s?\b/g, " ");
  return ["moment", "system", "sequence"].filter((k) => kept.includes(k));
}
// Statements in a 3D look visual contract: list items under the field, or
// quoted or plain sentences written inline after it.
function contractStatements(look) {
  const lines = look.split("\n");
  const i = lines.findIndex((l) => /\*\*Visual contract/i.test(l));
  if (i < 0) return 0;
  const inline = lines[i].replace(/^.*?\*\*Visual contract[^*]*\*\*:?/i, "").trim();
  let items = 0;
  for (let j = i + 1; j < lines.length; j++) {
    if (/^\s*- \*\*/.test(lines[j]) || /^#/.test(lines[j])) break; // the next field or heading
    if (/^\s*(?:\d+[.)]|[-*])\s+\S/.test(lines[j])) items++;
  }
  if (items) return items;
  if (!inline || empty(inline)) return 0;
  const quoted = inline.match(/["“][^"”]+["”]/g) ?? [];
  return quoted.length || sentences(inline).length;
}
const isTemplateSection = (n, body) => {
  // A conditional section left exactly as the template ships it.
  const t = splitSections(template).get(n);
  return t && t.body.replace(/\s+/g, " ").trim() === body.replace(/\s+/g, " ").trim();
};

const sections = splitSections(src);
const need = { concept: [1, 2, 3, 4, 5, 6, 7], build: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], done: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }[stage];

for (const n of need) if (!sections.has(n)) fail(n, `section ${n} is missing`);

// Generic: present table rows and fields have answers.
function checkFilled(n, { skipColumns = [], optionalRows = [] } = {}) {
  const s = sections.get(n);
  if (!s) return;
  let holes = 0;
  for (const t of tables(s.body)) {
    for (const row of t.rows) {
      const label = row[0];
      if (optionalRows.some((r) => label.toLowerCase().startsWith(r))) continue;
      row.forEach((c, i) => {
        if (i === 0 || skipColumns.includes(t.header[i])) return;
        if (empty(c)) {
          holes++;
          fail(n, `"${label || "(row)"}": no answer under "${t.header[i] ?? `column ${i + 1}`}"`);
        }
      });
    }
  }
  return holes;
}

// ---- section checks -----------------------------------------------------

// 1. Brief
if (sections.has(1)) {
  checkFilled(1, { optionalRows: ["subject appearance"] });
  const rows = tables(sections.get(1).body)[0]?.rows.map((r) => r[0].toLowerCase()) ?? [];
  if (!rows.some((r) => r.startsWith("hosting"))) warn(1, `no "Hosting and domain" row: social previews need the production URL`);
}

// 2. Purpose sentence
if (sections.has(2)) {
  const q = sections.get(2).body.split("\n").filter((l) => l.startsWith(">")).map((l) => l.replace(/^>\s?/, "")).join(" ").trim();
  if (empty(q)) fail(2, "the purpose sentence is empty");
  else {
    const n = sentences(q).length;
    const ands = (q.match(/\band\b/gi) ?? []).length;
    if (n > 1) fail(2, `the purpose is ${n} sentences; write one`);
    if (ands >= 3) fail(2, `the purpose uses "and" ${ands} times: it is several sites (SKILL.md step 1)`);
    if (n <= 1 && ands < 3) pass(2, "one purpose sentence");
  }
}

// 3. Concept
if (sections.has(3)) {
  const f = fields(sections.get(3).body);
  const statement = f.get("Statement");
  const object = [...f.entries()].find(([k]) => /concept object/i.test(k))?.[1];
  if (empty(statement)) fail(3, "the concept statement is empty");
  else {
    const n = sentences(statement).length;
    if (n < 2 || n > 4) warn(3, `the concept statement is ${n} sentence(s); aim for 2 to 4`);
  }
  if (empty(object)) fail(3, "no concept object or system is named");
  else pass(3, "concept object named");
}

// 4. Voice
if (sections.has(4)) {
  checkFilled(4);
  const rows = tables(sections.get(4).body)[0]?.rows.filter((r) => !empty(r[0])) ?? [];
  if (rows.length < 3) fail(4, `${rows.length} voice adjective(s); write three`);
  const f = fields(sections.get(4).body);
  if (empty(f.get("Sample headline"))) fail(4, "no sample headline");
}

// 5. Motif ledger
if (sections.has(5)) {
  const t = tables(sections.get(5).body)[0];
  const rows = t?.rows.filter((r) => !empty(r[0])) ?? [];
  if (rows.length < 2) fail(5, `${rows.length} motif(s); pick two or three`);
  else if (rows.length > 3) warn(5, `${rows.length} motifs; two or three carry a concept, more dilute it`);
  else pass(5, `${rows.length} motifs`);
  const appears = t?.header.findIndex((h) => /appears/i.test(h)) ?? -1;
  for (const r of rows) if (appears >= 0 && empty(r[appears])) fail(5, `motif "${r[0]}" says nowhere it appears`);
}

// 6. Story beats and shape
let shape = null;
if (sections.has(6)) {
  const body = sections.get(6).body;
  const beats = tables(body)[0];
  if (beats) for (const r of beats.rows) if (empty(r[1])) fail(6, `beat "${r[0]}" has no job`);
  const f = fields(body);
  const kinds = chosenShapes(f.get("Shape") ?? "");
  if (empty(f.get("Shape")) || kinds.length === 0) fail(6, "no shape chosen (moment, system or sequence)");
  else if (kinds.length === 3) fail(6, "the shape line still lists all three; choose one");
  else {
    shape = kinds;
    pass(6, `shape: ${kinds.join(" + ")}`);
  }
  if (empty(f.get("Reason"))) fail(6, "the shape has no reason");
  if (shape?.some((k) => k === "moment" || k === "sequence")) {
    // Check every copy: a page with two moments repeats these fields.
    const all = fieldList(body);
    const kind = shape.includes("sequence") ? "sequence" : "moment";
    for (const k of ["What", "Reduced-motion version", "Mobile version"]) {
      const vals = all.filter(([key]) => key === k).map(([, v]) => v);
      if (vals.length === 0 || vals.every(empty)) fail(6, `the ${kind} block has no "${k}"`);
      else if (vals.some(empty)) fail(6, `one ${kind} block has an empty "${k}"`);
    }
  }
  if (shape?.includes("system") && !shape.includes("moment") && !shape.includes("sequence")) {
    const rule = [...f.entries()].find(([k]) => /^the rule/i.test(k))?.[1];
    if (empty(rule)) fail(6, "the system has no one-sentence rule");
  }
}

// 7. Elements and reasons
let has3D = false;
if (sections.has(7)) {
  const t = tables(sections.get(7).body)[0];
  const reason = t?.header.findIndex((h) => /reason/i.test(h)) ?? -1;
  for (const r of t?.rows ?? []) {
    if (reason >= 0 && empty(r[reason])) fail(7, `"${r[0].slice(0, 40)}" has no reason`);
    // Any row named for 3D or WebGL ("3D", "3D scene", "WebGL") counts.
    if (/\b(3d|webgl)\b/i.test(r[0]) && !NO_3D.test((r[1] ?? "").trim()) && !empty(r[1])) has3D = true;
  }
}
// 7. Asset ledger: assets made in code are scored alone, before the page is.
if (sections.has(7)) {
  const ledger = tables(sections.get(7).body).find((t) => /^asset$/i.test(t.header[0] ?? ""));
  const rows = ledger?.rows.filter((r) => !empty(r[0])) ?? [];
  const col = (re) => ledger?.header.findIndex((h) => re.test(h)) ?? -1;
  for (const r of rows) {
    for (const [name, i] of [["form brief", col(/brief/i)], ["route", col(/route/i)]]) if (i >= 0 && empty(r[i])) fail(7, `asset "${r[0]}" has no ${name}`);
    const role = (r[col(/role/i)] ?? "").trim().toLowerCase();
    if (!/^(main|supporting)$/.test(role)) fail(7, `asset "${r[0]}": its role must be main or supporting (got "${role}")`);
    const bar = role === "supporting" ? 7 : 8;
    if (stage !== "done") continue;
    // Strict on purpose: "9/10" alone is one score, and loose text can hide a low one.
    const cell = (r[col(/score/i)] ?? "").trim();
    const m = /^\d+(\.\d+)?\/10$/.test(cell) ? null : /^(\d+(?:\.\d+)?)(?:\/10)?\s*\/\s*(\d+(?:\.\d+)?|none)(?:\/10)?$/i.exec(cell);
    const none = m && /none/i.test(m[2]), scores = m ? [Number(m[1]), none ? Infinity : Number(m[2])] : [];
    if (!m || scores[0] > 10 || (!none && scores[1] > 10)) fail(7, `asset "${r[0]}": write the score as "yours / theirs", such as 9 / 8, or 8 / none (got "${cell}")`);
    else if (Math.min(...scores) < bar) fail(7, `asset "${r[0]}" scored ${Math.min(...scores)}; a ${bar === 7 ? "supporting" : "main"} asset needs ${bar} to stay on the page (references/asset-craft.md)`);
    else if (none) warn(7, `asset "${r[0]}" has no second score; list it in the hand-over as not reviewed`);
  }
  if (rows.length) pass(7, `${rows.length} asset(s) in the ledger`);
  else if (has3D && stage !== "concept") warn(7, "the site has 3D, but the asset ledger is empty. List every object made in code (references/asset-craft.md)");
}
const lookBlock = (body) => /### 3D look\n([\s\S]*?)(?=\n### |\n## |$)/.exec(body)?.[1];
// A 3D look block with a contract also means the site has 3D, even if no row says so.
if (sections.has(8)) {
  const look = lookBlock(sections.get(8).body);
  if (look && contractStatements(look) > 0) has3D = true;
}

// 8. Tokens and the 3D look block
if (stage !== "concept" && sections.has(8)) {
  const body = sections.get(8).body;
  const color = tables(body)[0];
  const value = color?.header.findIndex((h) => /^value$/i.test(h)) ?? -1;
  for (const r of color?.rows ?? []) if (value >= 0 && empty(r[value])) fail(8, `token ${r[1] ?? r[0]} has no value`);
  const look = lookBlock(body);
  if (has3D) {
    if (!look) fail(8, "the site has 3D, but the 3D look block is missing (references/3d-look.md)");
    else {
      const f = fields(look);
      const statements = contractStatements(look);
      if (statements < 3) fail(8, `the visual contract has ${statements} statement(s); write 3 to 6 that a screenshot can check`);
      else if (statements > 6) warn(8, `the visual contract has ${statements} statements; keep the 3 to 6 that matter most`);
      for (const [k, v] of f) if (!/visual contract/i.test(k) && empty(v)) fail(8, `3D look: "${k}" is empty`);
    }
  }
}

// 9. Stack
if (stage !== "concept" && sections.has(9)) {
  const f = fields(sections.get(9).body);
  for (const k of ["Choice", "Reason"]) if (empty(f.get(k))) fail(9, `stack: "${k}" is empty`);
  if (f.has("Hosting target") && empty(f.get("Hosting target"))) fail(9, `stack: "Hosting target" is empty`);
  const confirmed = f.get("Confirmed by user");
  if (confirmed !== undefined && !/^yes\b/i.test(confirmed)) warn(9, "the stack is not confirmed by the user");
}

// 10. Fallbacks
if (stage !== "concept" && sections.has(10)) {
  checkFilled(10);
  if (has3D) {
    const t = tables(sections.get(10).body)[0];
    const col = t?.header.findIndex((h) => /webgl/i.test(h)) ?? -1;
    if (col < 0 || t.rows.every((r) => empty(r[col]) || /not affected/i.test(r[col])))
      fail(10, "the site has 3D, but no fallback says what happens with WebGL off");
  }
}

// 11. Anti-generic check
if (stage === "done" && sections.has(11)) {
  checkFilled(11, { skipColumns: ["Change made"] });
  // Every check the template lists must be there: a missing row is a skipped check.
  const key = (label) => label.replace(/\s*\(.*$/, "").trim().toLowerCase();
  const have = new Set((tables(sections.get(11).body)[0]?.rows ?? []).map((r) => key(r[0])));
  const want = (tables(splitSections(template).get(11)?.body ?? "")[0]?.rows ?? []).map((r) => r[0]);
  for (const label of want) if (!have.has(key(label))) fail(11, `the "${key(label)}" row is missing; run that check and record it`);
}

// 12. Critique log
if (stage === "done" && sections.has(12)) {
  const t = tables(sections.get(12).body)[0];
  const scored = (t?.rows ?? []).filter((r) => /\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?/.test(r[1] ?? ""));
  if (scored.length < 2) fail(12, `${scored.length} scored critique round(s); log at least two`);
  else pass(12, `${scored.length} critique rounds`);
  for (const r of scored) if (empty(r[2])) fail(12, `round ${r[0]} lists no fixes`);
}

// 13 to 15: only when filled in.
for (const n of [13, 14, 15]) {
  const s = sections.get(n);
  if (!s || isTemplateSection(n, s.body)) continue;
  checkFilled(n);
}

// Template guidance left in place.
{
  const guidance = new Set(
    [...template.matchAll(/^\*[^*\n].*\*$/gm)].map((m) => m[0].trim()),
  );
  let left = 0;
  for (const m of src.matchAll(/^\*[^*\n].*\*$/gm)) if (guidance.has(m[0].trim())) left++;
  if (left) warn("all", `${left} line(s) of italic template guidance are still in place; delete them when a section is done`);
}

// Markers for the hand-over.
const drafts = (src.match(/\[DRAFT[^\]]*\]/g) ?? []).length;
const todos = (src.match(/\[TODO[^\]]*\]/g) ?? []).length;
if (drafts || todos) report("info", "all", `${drafts} [DRAFT] and ${todos} [TODO] marker(s): list them in the hand-over`);

// ---- report ---------------------------------------------------------------

const fails = results.filter((r) => r.level === "fail");
if (asJson) {
  console.log(JSON.stringify({ file, stage, ok: fails.length === 0, results }, null, 2));
} else {
  const icon = { fail: "FAIL", warn: "warn", pass: " ok ", info: "info" };
  const order = { fail: 0, warn: 1, info: 2, pass: 3 };
  for (const r of [...results].sort((a, b) => order[a.level] - order[b.level] || String(a.section).localeCompare(String(b.section), undefined, { numeric: true })))
    console.log(`${icon[r.level]}  §${r.section}  ${r.msg}`);
  console.log(`\ncheck-design (${stage}): ${fails.length === 0 ? "pass" : `${fails.length} failure(s)`}`);
}
process.exit(fails.length ? 1 : 0);

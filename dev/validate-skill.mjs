#!/usr/bin/env node
/**
 * validate-skill.mjs — structural checks for this skill. Maintainer tool; the
 * agent that uses the skill never runs it.
 *
 *   node dev/validate-skill.mjs [skillDir=.]
 *
 * What it checks:
 *   1. Frontmatter: name and description exist, name is a lowercase slug,
 *      description fits the 1024-character limit and has no angle brackets.
 *   2. Paths: every `references/…`, `recipes/…`, `scripts/…`, `templates/…`,
 *      `examples/…`, `evals/…` and `dev/…` path named in any text file exists.
 *   3. Reachability: every reference file is named in SKILL.md, every script in
 *      scripts/ is named in SKILL.md, and every recipe has a row in the
 *      recipes/README.md index (and every row has a file).
 *   4. DESIGN.md sections: every "section N" points at a numbered section that
 *      exists in templates/DESIGN.md.
 *   5. Anchors: every quoted heading next to a reference path, in the forms
 *        `references/x.md`, "Heading"
 *        "Heading" in `references/x.md`
 *        `references/x.md` (Heading)
 *      matches a heading in that file. The bracket form is checked only when
 *      the text looks like a title: capital first letter, no comma, six words
 *      or fewer.
 *   6. Markdown: one H1 per file; relative [text](link) targets exist.
 *   7. README: the number word in "<Number> topic guides" matches the count
 *      of files in references/.
 *   8. Syntax: every .js and .mjs file parses as an ES module.
 *
 * Exit codes: 0 pass, 1 one or more failures, 3 setup error.
 * No dependencies. Node 18 or later.
 */

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, resolve, extname, dirname, sep } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(process.argv[2] ?? ".");
if (!existsSync(join(root, "SKILL.md"))) {
  console.error(`validate-skill: no SKILL.md in ${root}`);
  process.exit(3);
}

const SKIP_DIRS = new Set([".git", "node_modules", "screenshots", ".github"]);
const TEXT_EXT = new Set([".md", ".js", ".mjs", ".css", ".json", ".html"]);
const failures = [];
const notes = [];
const fail = (check, where, msg) => failures.push({ check, where, msg });

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    // Skip dot-folders (.git, .github, local worktrees and tool caches).
    if (statSync(p).isDirectory()) {
      if (!name.startsWith(".")) out.push(...walk(p));
    } else out.push(p);
  }
  return out;
}

const rel = (p) => relative(root, p).split(sep).join("/");
const files = walk(root).filter((p) => TEXT_EXT.has(extname(p)));
const text = new Map(files.map((p) => [rel(p), readFileSync(p, "utf8")]));
const read = (r) => text.get(r) ?? "";
const listDir = (d) =>
  existsSync(join(root, d))
    ? readdirSync(join(root, d)).filter((n) => statSync(join(root, d, n)).isFile())
    : [];
const lineOf = (src, index) => src.slice(0, index).split("\n").length;

// Markdown headings, ignoring fenced code blocks.
function headings(src) {
  const out = [];
  let fenced = false;
  for (const line of src.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) out.push({ level: m[1].length, title: m[2].trim() });
  }
  return out;
}
const norm = (s) => s.toLowerCase().replace(/[`*_]/g, "").replace(/\s+/g, " ").trim();

// 1. Frontmatter ------------------------------------------------------------
{
  const skill = read("SKILL.md");
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skill);
  if (!fm) fail("frontmatter", "SKILL.md", "missing --- frontmatter block");
  else {
    const field = (k) => {
      const m = new RegExp(`^${k}:\\s*(.*)$`, "m").exec(fm[1]);
      return m ? m[1].trim().replace(/^["']|["']$/g, "") : null;
    };
    const name = field("name");
    const desc = field("description");
    if (!name) fail("frontmatter", "SKILL.md", "missing name");
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64)
      fail("frontmatter", "SKILL.md", `name "${name}" must be a lowercase slug of 64 characters or fewer`);
    if (!desc) fail("frontmatter", "SKILL.md", "missing description");
    else {
      if (desc.length > 1024) fail("frontmatter", "SKILL.md", `description is ${desc.length} characters (limit 1024)`);
      if (/[<>]/.test(desc)) fail("frontmatter", "SKILL.md", "description contains < or >");
      notes.push(`description: ${desc.length}/1024 characters`);
    }
    // metadata.version is optional, but must be semver when present.
    const ver = /^[ \t]*version:[ \t]*["']?([^"'\s]+)["']?[ \t]*$/m.exec(fm[1]);
    if (ver && !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(ver[1]))
      fail("frontmatter", "SKILL.md", `metadata.version "${ver[1]}" must be semver, such as 1.0.0`);
    else if (ver) notes.push(`version: ${ver[1]}`);
  }
}

// 2. Paths named in text exist ------------------------------------------------
const PATH_RE = /\b((?:references|recipes|scripts|templates|examples|evals|dev)\/[A-Za-z0-9._\/-]*[A-Za-z0-9_-]\.[A-Za-z0-9]+)/g;
for (const [file, src] of text) {
  if (file.startsWith("evals/results/") || file === "dev/validate-skill.mjs") continue;
  for (const m of src.matchAll(PATH_RE)) {
    const target = m[1];
    if (!existsSync(join(root, target)))
      fail("paths", `${file}:${lineOf(src, m.index)}`, `names ${target}, which does not exist`);
  }
}

// 3. Reachability ---------------------------------------------------------
{
  const skill = read("SKILL.md");
  for (const n of listDir("references").filter((n) => n.endsWith(".md")))
    if (!skill.includes(`references/${n}`)) fail("reachability", `references/${n}`, "not named in SKILL.md");
  for (const n of listDir("scripts").filter((n) => n.endsWith(".mjs")))
    if (!skill.includes(`scripts/${n}`)) fail("reachability", `scripts/${n}`, "not named in SKILL.md");
  if (!skill.includes("templates/DESIGN.md")) fail("reachability", "templates/DESIGN.md", "not named in SKILL.md");

  const index = read("recipes/README.md");
  const tableSection = index.split(/^## /m).find((s) => s.startsWith("Index")) ?? "";
  const rows = new Set([...tableSection.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((m) => m[1]));
  const recipeFiles = listDir("recipes").filter((n) => n !== "README.md");
  for (const n of recipeFiles) if (!rows.has(n)) fail("reachability", `recipes/${n}`, "no row in the recipes/README.md index");
  for (const n of rows) if (!recipeFiles.includes(n)) fail("reachability", "recipes/README.md", `index row for ${n}, which does not exist`);
}

// 4. DESIGN.md section numbers ----------------------------------------------
{
  const sections = new Set(
    headings(read("templates/DESIGN.md"))
      .map((h) => /^(\d+)\./.exec(h.title)?.[1])
      .filter(Boolean)
      .map(Number),
  );
  if (sections.size === 0) fail("sections", "templates/DESIGN.md", "no numbered sections found");
  for (const [file, src] of text) {
    if (!file.endsWith(".md")) continue;
    for (const m of src.matchAll(/\bsections? (\d+)(?:\s*(?:,|and|to|-|–)\s*(\d+))?/gi)) {
      for (const n of [m[1], m[2]].filter(Boolean).map(Number))
        if (!sections.has(n)) fail("sections", `${file}:${lineOf(src, m.index)}`, `cites DESIGN.md section ${n}, which does not exist`);
    }
  }
}

// 5. Quoted heading anchors -----------------------------------------------
{
  const headingCache = new Map();
  const has = (target, title) => {
    if (!headingCache.has(target)) headingCache.set(target, headings(read(target)).map((h) => norm(h.title)));
    return headingCache.get(target).includes(norm(title));
  };
  const forms = [
    { re: /`((?:references|recipes)\/[a-z0-9-]+\.md)`,?\s*"([^"]+)"/g, file: 1, title: 2, strict: true },
    { re: /"([^"]+)"\s+in\s+`((?:references|recipes)\/[a-z0-9-]+\.md)`/g, file: 2, title: 1, strict: true },
    { re: /`((?:references|recipes)\/[a-z0-9-]+\.md)`\s*\(([^)]+)\)/g, file: 1, title: 2, strict: false },
  ];
  for (const [file, src] of text) {
    if (!file.endsWith(".md")) continue;
    for (const f of forms) {
      for (const m of src.matchAll(f.re)) {
        const target = m[f.file];
        const title = m[f.title].trim();
        if (!f.strict && !(/^[A-Z]/.test(title) && !title.includes(",") && title.split(/\s+/).length <= 6)) continue;
        if (!text.has(target)) continue; // reported by the paths check
        if (!has(target, title))
          fail("anchors", `${file}:${lineOf(src, m.index)}`, `"${title}" is not a heading in ${target}`);
      }
    }
  }
}

// 6. Markdown structure and relative links ----------------------------------
for (const [file, src] of text) {
  if (!file.endsWith(".md") || file.startsWith("evals/results/")) continue;
  const h1 = headings(src).filter((h) => h.level === 1).length;
  if (h1 !== 1) fail("markdown", file, `has ${h1} H1 headings (expected 1)`);
  for (const m of src.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const link = m[1].split("#")[0];
    if (!link || /^[a-z]+:/i.test(link)) continue;
    if (!existsSync(join(root, dirname(file), link)))
      fail("markdown", `${file}:${lineOf(src, m.index)}`, `link target ${m[1]} does not exist`);
  }
}

// 7. README count of topic guides --------------------------------------------
{
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
    "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one",
    "twenty-two", "twenty-three", "twenty-four", "twenty-five"];
  const m = /\b([A-Za-z-]+) topic guides\b/.exec(read("README.md"));
  const count = listDir("references").filter((n) => n.endsWith(".md")).length;
  if (m) {
    const said = words.indexOf(m[1].toLowerCase());
    if (said !== count) fail("readme", "README.md", `says "${m[1]} topic guides", but references/ has ${count}`);
  }
}

// 8. Syntax ---------------------------------------------------------------
// Every .js and .mjs file here is an ES module. `node --check file.js` can exit
// 0 on a broken ES module because of module-type detection, so pass the source
// on stdin with the module type stated.
for (const p of walk(root).filter((p) => [".js", ".mjs"].includes(extname(p)))) {
  const r = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    input: readFileSync(p, "utf8"),
    encoding: "utf8",
  });
  if (r.status !== 0) {
    const err = (r.stderr || r.stdout || String(r.error)).split(/\r?\n/);
    const at = err.find((l) => /^\[stdin\]:\d+/.test(l)) ?? "";
    const msg = err.find((l) => /Error/.test(l)) ?? err[0];
    fail("syntax", `${rel(p)}${at.replace(/^\[stdin\]/, "")}`, msg.trim());
  }
}

// Report ------------------------------------------------------------------
for (const n of notes) console.log(`note: ${n}`);
if (failures.length === 0) {
  console.log(`validate-skill: pass (${files.length} text files checked)`);
  process.exit(0);
}
const byCheck = Object.groupBy
  ? Object.groupBy(failures, (f) => f.check)
  : failures.reduce((a, f) => ((a[f.check] ??= []).push(f), a), {});
for (const [check, list] of Object.entries(byCheck)) {
  console.log(`\n[${check}] ${list.length}`);
  for (const f of list) console.log(`  ${f.where}: ${f.msg}`);
}
console.log(`\nvalidate-skill: ${failures.length} failure(s)`);
process.exit(1);

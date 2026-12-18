// Style and banned-name lints (spec REQ-093, REQ-186, REQ-187, REQ-188).
// `node scripts/lint-style.ts` checks content items, scorer text and the banned-names list over content/, src/ and docs/.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import dictionary from "dictionary-en-gb";
import nspell from "nspell";
import type { Problem } from "./lint-content.ts";

export interface Style {
  allowedVerbs: string[];
  bannedPhrases: string[];
  /** Words the British dictionary lacks but the text may use, each with the reason. Keep it short. */
  allowedWords: Record<string, string>;
  glossary: Record<string, string>;
}

const ROOT = new URL("..", import.meta.url).pathname;
export const loadStyle = (root: string = ROOT): Style => JSON.parse(readFileSync(join(root, "content", "style.json"), "utf8"));

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (w: string, flags = "i"): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, `u${flags}`);

/** Keys whose values are machine fields, match terms or formulas, not text a candidate reads. */
const MACHINE_KEYS = new Set([
  "id", "type", "origin", "ref", "seed", "anchor", "keywords", "terms", "formula", "unit", "skill", "group", "family", "kind", "tags",
  "topic", "sources", "assumption", "expected", "name", "expr", "inputs", "calc", "tol", "dp", "style", "stage", "dimension",
]);

/** The user-facing strings of one content item, in document order, each with its field path. */
export function userStrings(json: unknown): { field: string; text: string }[] {
  const out: { field: string; text: string }[] = [];
  const walk = (v: unknown, path: string, key: string): void => {
    if (typeof v === "string") {
      if (!MACHINE_KEYS.has(key)) out.push({ field: path, text: v });
    } else if (Array.isArray(v)) {
      v.forEach((x, i) => walk(x, `${path}[${i}]`, key));
    } else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k, k);
    }
  };
  walk(json, "", "");
  return out;
}

/** Offline British dictionary (Hunspell en-GB, read from node_modules). Built once. */
const speller = nspell({ aff: Buffer.from(dictionary.aff), dic: Buffer.from(dictionary.dic) });

/** Words of a text that a reader would see: template holes, regex escapes and email-like or code-like tokens are dropped. */
export function spellingWords(text: string): string[] {
  let plain = text;
  for (let prev = ""; prev !== plain; ) {
    prev = plain;
    plain = plain.replace(/\$\{[^{}]*\}/g, " "); // innermost template holes first
  }
  plain = plain.replace(/\\[bBdDsSwWnrt]/g, " ");
  const words = plain.match(/\p{L}[\p{L}'\u2019]*/gu) ?? [];
  // Skip capitalised abbreviations (the glossary rule reads them) and camelCase identifiers.
  return words.filter((w) => !/^\p{Lu}{2,}s?$/u.test(w) && !/\p{Ll}\p{Lu}/u.test(w)).map((w) => w.replace(/\u2019/g, "'"));
}

/** The words of one text that are not in the British dictionary and not in the allow-list, with a suggestion where one exists. */
export function misspelt(text: string, style: Style): { word: string; suggestion?: string }[] {
  const allowed = new Set(Object.keys(style.allowedWords).map((w) => w.toLowerCase()));
  const out: { word: string; suggestion?: string }[] = [];
  for (const word of spellingWords(text)) {
    const lower = word.toLowerCase();
    if (speller.correct(word) || speller.correct(lower) || allowed.has(lower)) continue;
    out.push({ word, suggestion: speller.suggest(word)[0] });
  }
  return out;
}

/** REQ-187 (British spelling, em dash, abbreviations, praise) for one text. `spans` names the field of each string. */
export function textProblems(file: string, spans: { field: string; text: string }[], style: Style): Problem[] {
  const out: Problem[] = [];
  for (const { field, text } of spans) {
    if (text.includes("\u2014")) out.push({ file, field, message: "contains an em dash" });
    for (const { word, suggestion } of misspelt(text, style)) {
      out.push({ file, field, message: `"${word}" is not in the British dictionary${suggestion ? `: try "${suggestion}"` : ""}` });
    }
    for (const phrase of style.bannedPhrases) {
      if (wordRe(phrase).test(text)) out.push({ file, field, message: `praise or verdict word "${phrase}"` });
    }
  }
  const whole = spans.map((s) => s.text).join("\n");
  for (const [abbr, full] of Object.entries(style.glossary)) {
    const m = wordRe(abbr, "").exec(whole);
    if (m && !whole.slice(0, m.index).toLowerCase().includes(full.toLowerCase())) {
      const at = spans.find((s) => wordRe(abbr, "").test(s.text));
      out.push({ file, field: at?.field ?? "(item)", message: `"${abbr}" is used before it is written out as "${full}"` });
    }
  }
  return out;
}

const firstWord = (s: string): string => /^[\p{L}']+/u.exec(s.trim())?.[0] ?? "";

/** REQ-188: a fix or a drill instruction starts with an allowed verb. */
export function imperativeProblem(file: string, field: string, text: string, style: Style): Problem[] {
  const w = firstWord(text);
  return style.allowedVerbs.includes(w) ? [] : [{ file, field, message: `must start with an allowed verb, not "${w}"` }];
}

/** All problems for one content item. */
export function styleProblems(file: string, json: unknown, style: Style = loadStyle()): Problem[] {
  const out = textProblems(file, userStrings(json), style);
  const item = json as { type?: string; instruction?: string; fixes?: unknown };
  if (item.type === "drill" && typeof item.instruction === "string") out.push(...imperativeProblem(file, "instruction", item.instruction, style));
  return out;
}

/** Banned names (REQ-186): one name a line; blank lines and lines starting with # are ignored. */
export function parseBanned(text: string): string[] {
  return text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}

export function bannedNameProblems(files: { file: string; text: string }[], names: string[]): Problem[] {
  const out: Problem[] = [];
  const res = names.map((n) => ({ n, re: wordRe(n) }));
  for (const { file, text } of files) {
    const lines = text.split("\n");
    for (const { n, re } of res) {
      const at = lines.findIndex((l) => re.test(l));
      if (at >= 0) out.push({ file, field: `line ${at + 1}`, message: `contains the banned name "${n}"` });
    }
  }
  return out;
}

const TEXT_EXT = /\.(json|md|ts|tsx|txt|html|css|yml|yaml)$/;
export function walkText(dir: string, root: string): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walkText(p, root));
    else if (TEXT_EXT.test(name)) out.push({ file: relative(root, p), text: readFileSync(p, "utf8") });
  }
  return out;
}

/** Content, source and documentation files the banned-names rule covers (REQ-186). The list itself is exempt. */
export function bannedNameScan(root: string = ROOT): Problem[] {
  const list = join(root, "content", "banned-names.txt");
  if (!existsSync(list)) return [{ file: "content/banned-names.txt", field: "(file)", message: "the banned-names list is missing" }];
  const names = parseBanned(readFileSync(list, "utf8"));
  const files = ["content", "src", "docs"]
    .flatMap((d) => walkText(join(root, d), root))
    .filter((f) => f.file !== "content/banned-names.txt");
  return bannedNameProblems(files, names);
}

/** Quoted strings of a TypeScript source (double, single, backtick). With `all`, one-word strings too. */
function quoted(src: string): string[] {
  return [...src.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

/** Text between JSX tags: plain words and punctuation only, so code between a `>` and a `<` is not read. `{...}` is skipped. */
export function jsxText(src: string): string[] {
  return [...src.matchAll(/>([A-Za-z0-9\s.,'\u2019:!?\u00a3%\/\-\u2014]*[A-Za-z][A-Za-z0-9\s.,'\u2019:!?\u00a3%\/\-\u2014]*)</g)]
    .map((m) => m[1]!.trim())
    .filter((t) => /[A-Za-z]{2}/.test(t));
}

/** Text the spelling and em dash rules read: quoted strings with a space (any quote), and JSX text. */
export function stringLiterals(src: string): string[] {
  return quoted(src).filter((s) => s.includes(" "));
}

/** REQ-093 and REQ-187 over one source file: praise in any quoted string or JSX text, one word too; em dashes and spelling where there is a space. */
export function sourceProblemsFor(file: string, src: string, style: Style): Problem[] {
  const looser = { ...style, glossary: {} };
  const spaced = [...stringLiterals(src), ...jsxText(src)];
  const out = textProblems(file, spaced.map((t, i) => ({ field: `string ${i + 1}`, text: t })), looser);
  const all = [...quoted(src), ...jsxText(src)].filter((t) => t && !spaced.includes(t));
  const praise = textProblems(file, all.map((t, i) => ({ field: `word ${i + 1}`, text: t })), { ...looser, bannedPhrases: style.bannedPhrases }).filter((p) => p.message.startsWith("praise"));
  return [...out, ...praise];
}

/** REQ-093 and REQ-187 over the scorer and interface source. */
export function sourceTextProblems(root: string = ROOT, style: Style = loadStyle(root)): Problem[] {
  return walkText(join(root, "src"), root)
    .filter((f) => /\.tsx?$/.test(f.file))
    .flatMap((f) => sourceProblemsFor(f.file, f.text, style));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const problems = [...bannedNameScan(), ...sourceTextProblems()];
  for (const p of problems) console.error(`${p.file}: ${p.field}: ${p.message}`);
  if (problems.length) {
    console.error(`${problems.length} style problem(s)`);
    process.exit(1);
  }
  console.log("style lint: 0 problems");
}

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

export type Files = Record<string, string>;

// Interface layer and the places that touch the document, storage or the network.
export const FORBIDDEN_PREFIXES = ["src/ui/", "src/review/", "src/main.tsx"];
export const FORBIDDEN_PACKAGES = [/^preact(\/|$)/, /^node:/, /^vite/];
// Document, storage, time, network and randomness. A word boundary keeps `data:` and `fetched` out.
export const FORBIDDEN_TOKENS: [string, RegExp][] = [
  ["document", /\bdocument\./],
  ["window", /\bwindow\./],
  ["localStorage", /\blocalStorage\b/],
  ["sessionStorage", /\bsessionStorage\b/],
  ["indexedDB", /\bindexedDB\b/],
  ["navigator", /\bnavigator\./],
  ["fetch", /\bfetch\s*\(/],
  ["XMLHttpRequest", /\bXMLHttpRequest\b/],
  ["WebSocket", /\bWebSocket\b/],
  ["Date", /\b(Date\.now|new Date|Date\()/],
  ["performance", /\bperformance\.now\b/],
  ["timer", /\b(setTimeout|setInterval|requestAnimationFrame)\s*\(/],
  ["Math.random", /\bMath\.random\b/],
];

const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

export function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

export function readTree(roots: string[]): Files {
  const files: Files = {};
  const add = (p: string) => (files[p] = readFileSync(p, "utf8"));
  for (const r of roots) for (const f of listFiles(r)) add(f);
  return files;
}

function resolve(from: string, spec: string, files: Files): string | null {
  const base = normalize(join(dirname(from), spec));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (c in files || (existsSync(c) && statSync(c).isFile())) return c;
  }
  return null;
}

export function importsOf(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(IMPORT)) found.push((m[1] ?? m[2] ?? m[3])!);
  return found;
}

// Code only: comments and the text of string literals are data, not use. `${...}` in a template stays.
function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""')
    .replace(/`(?:[^`\\$]|\\.|\$(?!\{))*`/g, "``");
}

// Walks the import graph from the entry folders. `read` loads a file that is not in `files`.
export function findViolations(entries: string[], files: Files, read: (p: string) => string = (p) => readFileSync(p, "utf8")): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = files[file] ?? read(file);
    for (const spec of importsOf(text)) {
      if (!spec.startsWith(".")) {
        if (FORBIDDEN_PACKAGES.some((r) => r.test(spec))) problems.push(`${file} imports package ${spec}`);
        continue;
      }
      const target = resolve(file, spec, files);
      if (!target) { problems.push(`${file} imports ${spec}, which does not resolve`); continue; }
      if (FORBIDDEN_PREFIXES.some((p) => target.startsWith(p))) problems.push(`${file} imports ${target} (interface layer or network)`);
      else queue.push(target);
    }
    const code = stripComments(text);
    for (const [name, re] of FORBIDDEN_TOKENS) if (re.test(code)) problems.push(`${file} uses ${name}`);
  }
  return problems;
}

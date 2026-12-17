// Requirement trace (spec section 2, STANDARD R1).
// Reads every `| REQ-` row of docs/spec.md, reads the [REQ-###] tags in Vitest
// and Playwright test titles, prints the matrix, and exits 1 when a MUST or
// MUST NOT has no test and is not pending, when a pending id has a test, or
// when a pending id is not a MUST of the spec.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export type Level = "MUST" | "MUST NOT" | "SHOULD" | "MAY";

export interface Requirement {
  id: string;
  level: Level;
  text: string;
  proof: string;
}

const LEVELS: readonly string[] = ["MUST", "MUST NOT", "SHOULD", "MAY"];

export function isMandatory(level: Level): boolean {
  return level === "MUST" || level === "MUST NOT";
}

/** Split one Markdown table row into trimmed cells. */
export function cells(row: string): string[] {
  const inner = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return inner.split("|").map((c) => c.trim());
}

/** Every requirement row of the spec, in document order. Throws on a malformed row. */
export function parseSpec(markdown: string): Requirement[] {
  const out: Requirement[] = [];
  for (const line of markdown.split("\n")) {
    if (!line.startsWith("| REQ-")) continue;
    const c = cells(line);
    const [id, level, text, proof] = c;
    if (c.length !== 4 || !id || !/^REQ-\d{3}$/.test(id)) {
      throw new Error(`malformed requirement row: ${line.slice(0, 60)}`);
    }
    if (!level || !LEVELS.includes(level)) {
      throw new Error(`${id}: unknown level "${level}"`);
    }
    out.push({ id, level: level as Level, text: text ?? "", proof: proof ?? "" });
  }
  return out;
}

const TITLE = /\b(?:it|test)(?:\.(?:only|skip|todo|fails|concurrent))?\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const TAG = /\[([^\]]*)\]/g;
const ID = /REQ-\d{3}/g;

/** The requirement ids tagged in the test titles of one source file. */
export function tagsInSource(source: string): string[] {
  const ids: string[] = [];
  for (const m of source.matchAll(TITLE)) {
    const title = m[2] ?? "";
    for (const t of title.matchAll(TAG)) {
      for (const id of (t[1] ?? "").matchAll(ID)) ids.push(id[0]);
    }
  }
  return ids;
}

export interface TraceRow {
  id: string;
  level: Level;
  tests: number;
  status: "tested" | "pending" | "untested" | "optional";
}

export interface TraceResult {
  rows: TraceRow[];
  errors: string[];
}

/**
 * Compare spec, tags and the pending list.
 * `tags` maps a requirement id to the number of test titles that carry it.
 */
export function trace(reqs: Requirement[], tags: Map<string, number>, pending: string[]): TraceResult {
  const errors: string[] = [];
  const byId = new Map<string, Requirement>();
  for (const r of reqs) {
    if (byId.has(r.id)) errors.push(`${r.id}: id used twice in the spec`);
    byId.set(r.id, r);
  }
  const pendingSet = new Set<string>();
  for (const id of pending) {
    if (pendingSet.has(id)) errors.push(`${id}: listed twice as pending`);
    pendingSet.add(id);
    const r = byId.get(id);
    if (!r) errors.push(`${id}: pending but not in the spec`);
    else if (!isMandatory(r.level)) errors.push(`${id}: pending but is a ${r.level}, not a MUST`);
  }
  for (const id of tags.keys()) {
    if (!byId.has(id)) errors.push(`${id}: tagged in a test but not in the spec`);
  }
  const rows: TraceRow[] = [];
  for (const r of byId.values()) {
    const n = tags.get(r.id) ?? 0;
    let status: TraceRow["status"];
    if (!isMandatory(r.level)) status = n > 0 ? "tested" : "optional";
    else if (n > 0) {
      status = "tested";
      if (pendingSet.has(r.id)) errors.push(`${r.id}: has a test but is still pending; remove it from the list`);
    } else if (pendingSet.has(r.id)) status = "pending";
    else {
      status = "untested";
      errors.push(`${r.id}: ${r.level} with no test`);
    }
    rows.push({ id: r.id, level: r.level, tests: n, status });
  }
  return { rows, errors };
}

function testFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...testFiles(p));
    else if (/\.(test|spec)\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out.sort();
}

export function readPending(path: string): string[] {
  if (!existsSync(path)) return [];
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  const list = (data as { pending?: unknown }).pending;
  if (!Array.isArray(list) || !list.every((x) => typeof x === "string")) {
    throw new Error(`${path}: "pending" must be a list of requirement ids`);
  }
  return list;
}

export function main(root = "."): number {
  const reqs = parseSpec(readFileSync(join(root, "docs/spec.md"), "utf8"));
  const tags = new Map<string, number>();
  for (const f of [...testFiles(join(root, "tests")), ...testFiles(join(root, "e2e"))]) {
    for (const id of tagsInSource(readFileSync(f, "utf8"))) tags.set(id, (tags.get(id) ?? 0) + 1);
  }
  const pending = readPending(join(root, "scripts/trace-pending.json"));
  const { rows, errors } = trace(reqs, tags, pending);
  console.log("| Requirement | Level | Tests | Status |");
  console.log("| --- | --- | --- | --- |");
  for (const r of rows) console.log(`| ${r.id} | ${r.level} | ${r.tests} | ${r.status} |`);
  const count = (s: TraceRow["status"]) => rows.filter((r) => r.status === s).length;
  const musts = rows.filter((r) => isMandatory(r.level)).length;
  console.log(
    `\n${rows.length} requirements, ${musts} MUST or MUST NOT: ` +
      `${count("tested")} tested, ${count("pending")} pending, ${count("untested")} untested.`,
  );
  for (const e of errors) console.error(`trace: ${e}`);
  return errors.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main());
}

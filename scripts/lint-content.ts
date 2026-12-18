// Content lint (spec REQ-170, REQ-174 to REQ-179, REQ-185). Run by the build: `node scripts/lint-content.ts [dir]`.
// Exits 1 and names the file and the field of every problem.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import Ajv from "ajv";
import { styleProblems } from "./lint-style.ts";
import { leakedAnswers, parseSources, sourceProblems, verifyNumbers, type Anchor } from "./lint-numbers.ts";

export const TYPE_DIRS: Record<string, string> = {
  case: "cases",
  estimation: "estimations",
  chart: "charts",
  maths: "maths",
  drill: "drills",
  audio: "audio",
  diagnostic: "diagnostic",
};

export interface Problem {
  file: string;
  field: string;
  message: string;
}

export const formatProblem = (p: Problem): string => `${p.file}: ${p.field}: ${p.message}`;

const SCHEMA_DIR = join(new URL("..", import.meta.url).pathname, "content", "schema");

type Validator = ReturnType<InstanceType<typeof Ajv>["compile"]>;
let validators: Record<string, Validator> | undefined;

function getValidators(): Record<string, Validator> {
  if (validators) return validators;
  const ajv = new Ajv({ allErrors: true, strict: false });
  validators = {};
  for (const type of Object.keys(TYPE_DIRS)) {
    validators[type] = ajv.compile(JSON.parse(readFileSync(join(SCHEMA_DIR, `${type}.schema.json`), "utf8")));
  }
  return validators;
}

/** "/topics/0/terms" -> "topics[0].terms" */
function fieldOf(instancePath: string, params: Record<string, unknown>): string {
  let path = instancePath
    .split("/")
    .filter(Boolean)
    .map((s) => (/^\d+$/.test(s) ? `[${s}]` : `.${s}`))
    .join("")
    .replace(/^\./, "");
  const missing = params.missingProperty;
  if (typeof missing === "string") path = path ? `${path}.${missing}` : missing;
  const extra = params.additionalProperty;
  if (typeof extra === "string") path = path ? `${path}.${extra}` : extra;
  return path || "(item)";
}

/** Two match terms or keywords overlap when equal, or when one is a stem (`measure*`) of the other. Case ignored. */
function overlaps(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  const stem = (s: string) => (s.endsWith("*") ? s.slice(0, -1) : null);
  const sx = stem(x);
  const sy = stem(y);
  if (sx !== null && sy !== null) return sx.startsWith(sy) || sy.startsWith(sx);
  if (sx !== null) return y.startsWith(sx);
  if (sy !== null) return x.startsWith(sy);
  return x === y;
}

function keywordProblems(file: string, c: any): Problem[] {
  const out: Problem[] = [];
  const data: any[] = Array.isArray(c.data) ? c.data : [];
  const topics: any[] = Array.isArray(c.topics) ? c.topics : [];
  for (let i = 0; i < data.length; i++) {
    for (let j = i + 1; j < data.length; j++) {
      for (const a of data[i].keywords ?? []) {
        for (const b of data[j].keywords ?? []) {
          if (overlaps(a, b)) {
            out.push({ file, field: `data[${j}].keywords`, message: `case ${c.id}: keyword "${a}" is in data ${data[i].id} and in data ${data[j].id}` });
          }
        }
      }
    }
  }
  for (let i = 0; i < data.length; i++) {
    for (const t of topics) {
      for (const a of data[i].keywords ?? []) {
        for (const term of t.terms ?? []) {
          if (overlaps(a, term)) {
            out.push({ file, field: `data[${i}].keywords`, message: `case ${c.id}: keyword "${a}" is in data ${data[i].id} and is also a match term of clarification ${t.id}` });
          }
        }
      }
    }
  }
  return out;
}

/** With `anchors` (from content/SOURCES.md) the source rules of REQ-178 and REQ-179 run too. */
export function lintItems(items: { file: string; json: unknown }[], anchors?: Map<string, Anchor>): Problem[] {
  const out: Problem[] = [];
  const used = new Set<string>();
  const v = getValidators();
  for (const { file, json } of items) {
    const type = (json as { type?: unknown } | null)?.type;
    if (typeof json !== "object" || json === null || typeof type !== "string" || !(type in TYPE_DIRS)) {
      out.push({ file, field: "type", message: `must be one of ${Object.keys(TYPE_DIRS).join(", ")}` });
      continue;
    }
    const validate = v[type]!;
    if (!validate(json)) {
      for (const e of validate.errors ?? []) {
        out.push({ file, field: fieldOf(e.instancePath, (e.params ?? {}) as Record<string, unknown>), message: e.message ?? "invalid" });
      }
      continue;
    }
    if (type === "case") out.push(...keywordProblems(file, json));
    out.push(...verifyNumbers(file, json), ...leakedAnswers(file, json), ...styleProblems(file, json));
    if (anchors) out.push(...sourceProblems(file, json, anchors, used));
  }
  if (anchors) {
    for (const id of anchors.keys()) {
      if (!used.has(id)) out.push({ file: "SOURCES.md", field: id, message: `anchor ${id} is used by no content item` });
    }
  }
  return out;
}

export const MINIMUMS: Record<string, number> = { case: 8, estimation: 8, chart: 6, maths: 12, drill: 24, audio: 2, diagnostic: 1 };
export const SKILLS = ["ask", "build", "drive", "compute", "check", "insight", "conclude", "maths"];

/** REQ-171: the version 1.0 counts, and diagnostic parts that point at items that exist. */
export function countProblems(items: { file: string; json: unknown }[]): Problem[] {
  const out: Problem[] = [];
  const of = (type: string): any[] => items.map((i) => i.json as any).filter((j) => j?.type === type);
  for (const [type, min] of Object.entries(MINIMUMS)) {
    const n = of(type).length;
    if (n < min) out.push({ file: `content/${TYPE_DIRS[type]}`, field: "(count)", message: `${n} ${type} items, at least ${min} needed` });
  }
  const groups = new Set(of("maths").map((m) => m.group));
  if (groups.size < 6) out.push({ file: "content/maths", field: "group", message: `${groups.size} groups, at least 6 needed` });
  for (const skill of SKILLS) {
    const n = of("drill").filter((d) => d.skill === skill).length;
    if (n < 2) out.push({ file: "content/drills", field: "skill", message: `${n} drills for ${skill}, at least 2 needed` });
  }
  const ids = (type: string) => new Set(of(type).map((j) => j.id));
  const refType: Record<string, string> = { opening: "case", estimation: "estimation", chart: "chart", conclusion: "case" };
  for (const { file, json } of items) {
    const d = json as any;
    if (d?.type !== "diagnostic") continue;
    d.parts.forEach((part: any, i: number) => {
      const want = refType[part.kind];
      if (want && !ids(want).has(part.ref)) out.push({ file, field: `parts[${i}].ref`, message: `no ${want} with id ${part.ref}` });
    });
  }
  return out;
}

export function loadItems(dir: string): { file: string; json: unknown }[] {
  const items: { file: string; json: unknown }[] = [];
  for (const sub of Object.values(TYPE_DIRS)) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((n) => n.endsWith(".json")).sort()) {
      items.push({ file: relative(dir, join(d, f)), json: JSON.parse(readFileSync(join(d, f), "utf8")) });
    }
  }
  return items;
}

export function lintDir(dir: string): Problem[] {
  const items: { file: string; json: unknown }[] = [];
  const problems: Problem[] = [];
  for (const sub of Object.values(TYPE_DIRS)) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((n) => n.endsWith(".json")).sort()) {
      const file = relative(dir, join(d, f));
      try {
        items.push({ file, json: JSON.parse(readFileSync(join(d, f), "utf8")) });
      } catch (e) {
        problems.push({ file, field: "(file)", message: `invalid JSON: ${(e as Error).message}` });
      }
    }
  }
  const src = join(dir, "SOURCES.md");
  if (!existsSync(src)) return [...problems, { file: "SOURCES.md", field: "(file)", message: "content/SOURCES.md is missing" }, ...lintItems(items)];
  const parsed = parseSources(readFileSync(src, "utf8"));
  return [...problems, ...parsed.problems, ...lintItems(items, parsed.anchors)];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = process.argv[2] ?? join(new URL("..", import.meta.url).pathname, "content");
  const problems = [...lintDir(dir), ...countProblems(loadItems(dir))];
  if (problems.length) {
    for (const p of problems) console.error(formatProblem(p));
    console.error(`${problems.length} content problem(s)`);
    process.exit(1);
  }
  console.log("content lint: 0 problems");
}

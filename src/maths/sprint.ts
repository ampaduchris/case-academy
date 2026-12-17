// Maths sprint generation (spec REQ-111) and the small formula evaluator that the content lint also uses.
// No eval, no Function: the page forbids unsafe-eval (REQ-005).
import type { Unit } from "./units";

export interface MathsFamily {
  id: string;
  type: "maths";
  group: string;
  title: string;
  unit: Unit;
  tol: number;
  dp: number;
  method: string;
  question: string;
  params: Record<string, { min: number; max: number; step?: number }>;
  formula: string;
}

export interface SprintItem {
  familyId: string;
  group: string;
  unit: Unit;
  tol: number;
  dp: number;
  method: string;
  question: string;
  params: Record<string, number>;
  reference: number;
}

type Tok = { k: "num"; v: number } | { k: "id"; v: string } | { k: "op"; v: string };

function tokenise(src: string): Tok[] {
  const out: Tok[] = [];
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/()]))/y;
  let i = 0;
  while (i < src.length) {
    if (/^\s*$/.test(src.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error(`unexpected character at ${i} in formula "${src}"`);
    if (m[1] !== undefined) out.push({ k: "num", v: Number(m[1]) });
    else if (m[2] !== undefined) out.push({ k: "id", v: m[2] });
    else out.push({ k: "op", v: m[3]! });
    i = re.lastIndex;
  }
  return out;
}

/** Evaluate + - * / ( ) over numbers and named values. Throws on an unknown name or a non-finite result. */
export function evalFormula(src: string, vars: Record<string, number>): number {
  const toks = tokenise(src);
  let p = 0;
  const peek = () => toks[p];
  const expr = (): number => {
    let v = term();
    for (let t = peek(); t && t.k === "op" && (t.v === "+" || t.v === "-"); t = peek()) {
      p++;
      const r = term();
      v = t.v === "+" ? v + r : v - r;
    }
    return v;
  };
  const term = (): number => {
    let v = unary();
    for (let t = peek(); t && t.k === "op" && (t.v === "*" || t.v === "/"); t = peek()) {
      p++;
      const r = unary();
      v = t.v === "*" ? v * r : v / r;
    }
    return v;
  };
  const unary = (): number => {
    const t = peek();
    if (t && t.k === "op" && (t.v === "-" || t.v === "+")) {
      p++;
      const v = unary();
      return t.v === "-" ? -v : v;
    }
    return atom();
  };
  const atom = (): number => {
    const t = toks[p++];
    if (!t) throw new Error(`formula "${src}" ends early`);
    if (t.k === "num") return t.v;
    if (t.k === "id") {
      const v = vars[t.v];
      if (v === undefined) throw new Error(`unknown name ${t.v} in formula "${src}"`);
      return v;
    }
    if (t.v === "(") {
      const v = expr();
      const c = toks[p++];
      if (!c || c.k !== "op" || c.v !== ")") throw new Error(`missing ) in formula "${src}"`);
      return v;
    }
    throw new Error(`unexpected ${t.v} in formula "${src}"`);
  };
  const v = expr();
  if (p !== toks.length) throw new Error(`unexpected token in formula "${src}"`);
  if (!Number.isFinite(v)) throw new Error(`formula "${src}" is not finite`);
  return v;
}

/** mulberry32: a 32-bit seeded generator. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draw(rand: () => number, spec: { min: number; max: number; step?: number }): number {
  const step = spec.step ?? 1;
  const n = Math.floor((spec.max - spec.min) / step) + 1;
  return spec.min + Math.floor(rand() * n) * step;
}

export function generateItem(family: MathsFamily, seed: number): SprintItem {
  const rand = rng(seed ^ hash(family.id));
  const params: Record<string, number> = {};
  for (const name of Object.keys(family.params).sort()) params[name] = draw(rand, family.params[name]!);
  const question = family.question.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
  return {
    familyId: family.id,
    group: family.group,
    unit: family.unit,
    tol: family.tol,
    dp: family.dp,
    method: family.method,
    question,
    params,
    reference: evalFormula(family.formula, params),
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Ten items from the families, cycling in a seeded shuffled order so that families repeat as little as possible. */
export function generateSprint(families: MathsFamily[], seed: number, opts: { groups?: string[]; n?: number } = {}): SprintItem[] {
  const pool = families.filter((f) => !opts.groups || opts.groups.includes(f.group)).sort((a, b) => a.id.localeCompare(b.id));
  if (pool.length === 0) return [];
  const n = opts.n ?? 10;
  const rand = rng(seed);
  const order: MathsFamily[] = [];
  while (order.length < n) {
    const round = [...pool];
    for (let i = round.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [round[i], round[j]] = [round[j]!, round[i]!];
    }
    order.push(...round);
  }
  return order.slice(0, n).map((f, i) => generateItem(f, (seed + i * 7919) >>> 0));
}

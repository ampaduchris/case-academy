// Spoken arithmetic: finds statements such as "40 times 90 is 3,600" and checks them (spec 8.4 Compute).
export interface Statement {
  computed: number;
  stated: number;
  /** More than 10% from the true result, allowing a shift by thousands ("16.2" for "16.2 million"). */
  error: boolean;
}

const TOKEN = new RegExp(
  [
    "(?<num>[£$€]?\\d+(?:,\\d+)*(?:\\.\\d+)?)(?:\\s?(?<big>thousand|million|billion)(?![a-z])|(?<small>k|bn|m)(?![a-z]))?(?<pct>%)?",
    "(?<op>\\btimes\\b|\\bmultiplied by\\b|\\bdivided by\\b|\\bover\\b|\\bplus\\b|\\bminus\\b|[×÷+/−]|\\s-\\s)",
    "(?<x>\\bx\\b)",
    "(?<eq>\\bis\\b|\\bequals?\\b|=|\\bgives\\b|\\bcomes to\\b|\\bmakes\\b|which is|that is)",
    "(?<approx>\\babout\\b|\\broughly\\b|\\baround\\b|\\bapproximately\\b|\\bjust over\\b|\\bjust under\\b)",
    "(?<word>[a-zà-ɏ']+)",
    "(?<stop>[.;?!])",
    "(?<comma>,)",
  ].join("|"),
  "giu",
);
const MULT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, k: 1e3, bn: 1e9, m: 1e6 };
const PASS = new Set(["and", "so", "then", "the", "a", "an", "of", "about", "roughly", "around", "approximately"]);

function value(g: Record<string, string | undefined>): number {
  const raw = (g.num ?? "").replace(/[£$€,]/g, "");
  let v = Number(raw);
  const m = MULT[(g.big ?? g.small ?? "").toLowerCase()];
  if (m) v *= m;
  if (g.pct) v /= 100;
  return v;
}

const SCALES = [1, 1e3, 1e-3, 1e6, 1e-6, 1e9, 1e-9];

export function sameWithin(stated: number, computed: number, tol = 0.1): boolean {
  if (computed === 0) return Math.abs(stated) <= 1e-9;
  return SCALES.some((s) => Math.abs(stated * s - computed) <= tol * Math.abs(computed) + 1e-9);
}

export function findStatements(norm: string): Statement[] {
  const out: Statement[] = [];
  let vals: number[] = [];
  let ops: string[] = [];
  let expectNum = false;
  let pendingEq = false;
  let prevComma = false;
  const reset = () => {
    vals = [];
    ops = [];
    expectNum = false;
    pendingEq = false;
  };
  const evaluate = (): number => {
    let v = vals[0]!;
    for (let i = 0; i < ops.length; i++) {
      const r = vals[i + 1]!;
      const o = ops[i]!;
      v = o === "+" ? v + r : o === "-" ? v - r : o === "*" ? v * r : r === 0 ? NaN : v / r;
    }
    return v;
  };
  for (const m of norm.matchAll(TOKEN)) {
    const g = m.groups ?? {};
    const wasComma = prevComma;
    prevComma = false;
    if (g.num !== undefined) {
      const v = value(g);
      if (!Number.isFinite(v)) {
        reset();
      } else if (pendingEq && vals.length > 0) {
        const computed = evaluate();
        if (Number.isFinite(computed)) out.push({ computed, stated: v, error: !sameWithin(v, computed) });
        vals = [v];
        ops = [];
        expectNum = false;
        pendingEq = false;
      } else if (expectNum) {
        vals.push(v);
        expectNum = false;
      } else {
        vals = [v];
        ops = [];
        pendingEq = false;
      }
    } else if (g.op !== undefined || g.x !== undefined) {
      const o = (g.op ?? "x").trim().toLowerCase();
      const code = o === "times" || o === "multiplied by" || o === "×" || o === "x" ? "*" : o === "divided by" || o === "over" || o === "÷" || o === "/" ? "/" : o === "plus" || o === "+" ? "+" : "-";
      if (vals.length > 0 && !expectNum && !pendingEq) {
        ops.push(code);
        expectNum = true;
      } else reset();
    } else if (g.eq !== undefined) {
      if (vals.length > 0 && ops.length > 0 && !expectNum) pendingEq = true;
      else reset();
    } else if (g.approx !== undefined) {
      if (!pendingEq && wasComma && vals.length > 0 && ops.length > 0 && !expectNum) pendingEq = true;
    } else if (g.word !== undefined) {
      if (!PASS.has(g.word)) reset();
    } else if (g.stop !== undefined) {
      reset();
    } else if (g.comma !== undefined) {
      prevComma = true;
    }
  }
  return out;
}

// Number, source and origin rules of the content lint (spec REQ-175 to REQ-179, REQ-185).
// Called by lint-content.ts. Each rule returns problems that name the file, the field and the item.
import { evalFormula } from "../src/maths/sprint.ts";
import { extractFigures, sameFigure } from "../src/scorer/figures.ts";

export interface NumProblem {
  file: string;
  field: string;
  message: string;
}

export interface Anchor {
  id: string;
  fields: Record<string, string>;
}

/** The eight fields every anchor carries (REQ-178), in the column order of content/SOURCES.md. */
export const ANCHOR_FIELDS = ["value", "unit", "year", "source", "url", "quote", "accessed", "confidence"] as const;

const DEFAULT_TOL = 0.001;
const LEAK_TOL = 0.005;
const IDENT = /[A-Za-z_][A-Za-z0-9_]*/g;

/** Reads the anchor table of content/SOURCES.md: every row that begins `| A-`. */
export function parseSources(md: string): { anchors: Map<string, Anchor>; problems: NumProblem[] } {
  const anchors = new Map<string, Anchor>();
  const problems: NumProblem[] = [];
  for (const line of md.split("\n")) {
    if (!line.startsWith("| A-")) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    const id = cells[0]!;
    const fields: Record<string, string> = {};
    ANCHOR_FIELDS.forEach((f, i) => (fields[f] = cells[i + 1] ?? ""));
    for (const f of ANCHOR_FIELDS) {
      if (!fields[f]) problems.push({ file: "SOURCES.md", field: `${id}.${f}`, message: `anchor ${id} has no ${f}` });
    }
    if (fields.value && !Number.isFinite(Number(fields.value.replace(/,/g, "")))) {
      problems.push({ file: "SOURCES.md", field: `${id}.value`, message: `anchor ${id} value "${fields.value}" is not a number` });
    }
    if (fields.url && !/^https:\/\//.test(fields.url)) problems.push({ file: "SOURCES.md", field: `${id}.url`, message: `anchor ${id} URL must start https://` });
    if (fields.accessed && !/^\d{4}-\d{2}-\d{2}$/.test(fields.accessed)) problems.push({ file: "SOURCES.md", field: `${id}.accessed`, message: `anchor ${id} access date must be YYYY-MM-DD` });
    if (anchors.has(id)) problems.push({ file: "SOURCES.md", field: id, message: `anchor ${id} is listed twice` });
    anchors.set(id, { id, fields });
  }
  return { anchors, problems };
}

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const near = (a: number, b: number, tol: number) => sameFigure(a, b) || rel(a, b) <= tol || (Math.abs(b) < 1e-12 && Math.abs(a) < 1e-12);

/** Evaluates a list of steps in order over an environment, recording every mismatch (REQ-175). */
function verifySteps(file: string, field: string, item: string, env: Record<string, number>, steps: any[], out: NumProblem[]): void {
  steps.forEach((s, i) => {
    let v: number;
    try {
      v = evalFormula(s.formula, env);
    } catch (e) {
      out.push({ file, field: `${field}[${i}].formula`, message: `${item}: step ${s.id} formula "${s.formula}" does not evaluate: ${(e as Error).message}` });
      return;
    }
    env[s.id] = v;
    const tol = s.tol ?? DEFAULT_TOL;
    if (!near(v, s.expected, tol)) {
      out.push({ file, field: `${field}[${i}].expected`, message: `${item}: step ${s.id} recomputes to ${round(v)}, not ${s.expected} (tolerance ${tol})` });
    }
  });
}

const round = (v: number) => Number(v.toPrecision(6));

function checkOne(file: string, field: string, item: string, env: Record<string, number>, f: { formula: string; expected: number; tol?: number }, out: NumProblem[]): number | null {
  try {
    const v = evalFormula(f.formula, env);
    const tol = f.tol ?? DEFAULT_TOL;
    if (!near(v, f.expected, tol)) out.push({ file, field: `${field}.expected`, message: `${item}: ${field} recomputes to ${round(v)}, not ${f.expected}` });
    return v;
  } catch (e) {
    out.push({ file, field: `${field}.formula`, message: `${item}: ${field} formula does not evaluate: ${(e as Error).message}` });
    return null;
  }
}

const inputEnv = (inputs: any[]): Record<string, number> => Object.fromEntries((inputs ?? []).map((i) => [i.id, i.value]));

function chartEnv(chart: any): Record<string, number> {
  const env: Record<string, number> = {};
  for (const s of chart?.series ?? []) (s.values ?? []).forEach((v: number, i: number) => (env[`${s.name}_${i}`] = v));
  return env;
}

/** REQ-175 and REQ-176: recompute every derived number; the two depths and the reference agree. */
export function verifyNumbers(file: string, x: any): NumProblem[] {
  const out: NumProblem[] = [];
  if (x.type === "case") {
    verifySteps(file, "steps", x.id, inputEnv(x.inputs), x.steps ?? [], out);
  } else if (x.type === "estimation") {
    const envs: Record<string, Record<string, number>> = {};
    const finals: Record<string, number> = {};
    for (const [name, d] of Object.entries<any>(x.depths ?? {})) {
      const env = inputEnv(x.inputs);
      verifySteps(file, `depths.${name}.steps`, x.id, env, d.steps ?? [], out);
      envs[name] = env;
      const last = (d.steps ?? []).at(-1);
      if (last) finals[name] = env[last.id]!;
    }
    const all = Object.assign({}, ...Object.values(envs));
    const ref = checkOne(file, "reference", x.id, all, x.reference, out);
    const chk = checkOne(file, "check", x.id, all, x.check, out);
    const ratio = (a: number, b: number) => Math.max(a, b) / Math.min(a, b);
    const tolF = x.tolerance;
    const named: [string, number | null | undefined][] = [["quick", finals.quick], ["full", finals.full], ["reference", ref]];
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const [na, a] = named[i]!;
        const [nb, b] = named[j]!;
        if (a == null || b == null) continue;
        if (!(a > 0 && b > 0) || ratio(a, b) > tolF) {
          out.push({ file, field: "depths", message: `${x.id}: ${na} (${round(a)}) and ${nb} (${round(b)}) differ by more than the tolerance factor ${tolF} (REQ-176)` });
        }
      }
    }
    if (ref != null && chk != null && (!(chk > 0) || ratio(chk, ref) > tolF)) {
      out.push({ file, field: "check", message: `${x.id}: the check (${round(chk)}) is outside the tolerance factor ${tolF} of the reference (${round(ref)})` });
    }
  } else if (x.type === "chart") {
    const env = chartEnv(x.chart);
    (x.insights ?? []).forEach((ins: any, i: number) => {
      if (ins.formula === undefined) return;
      checkOne(file, `insights[${i}]`, x.id, env, ins, out);
    });
  }
  return out;
}

/** REQ-177: a data item's text holds no figure equal (within 0.5%) to a step's expected value. */
export function leakedAnswers(file: string, x: any): NumProblem[] {
  if (x.type !== "case") return [];
  const out: NumProblem[] = [];
  const results: { id: string; v: number }[] = (x.steps ?? []).map((s: any) => ({ id: s.id, v: s.expected }));
  (x.data ?? []).forEach((d: any, i: number) => {
    for (const f of figuresIn(d.text ?? "")) {
      for (const r of results) {
        if (candidates(f).some((c) => near(c, r.v, LEAK_TOL))) {
          out.push({ file, field: `data[${i}].text`, message: `case ${x.id}: data ${d.id} gives "${f.raw}", which is the result of step ${r.id} (${r.v})` });
        }
      }
    }
  });
  return out;
}

/** Figures in text, ignoring clock times such as 16:00 and position labels such as "week 4" or "year 3". */
const POSITION = /\b(?:week|year|day|month|step|stage|part|chapter|table|row)\s+\d{1,2}\b/gi;
function figuresIn(text: string) {
  const blank = (m: string) => " ".repeat(m.length);
  return extractFigures(text.replace(/\b\d{1,2}:\d{2}\b/g, blank).replace(POSITION, blank));
}

/** A percentage can stand for a share (0.12) or for points (12). */
const candidates = (f: { value: number; percent: boolean }) => (f.percent ? [f.value / 100, f.value] : [f.value]);

/** The identifiers a formula reads. */
const idents = (formula: string) => formula.match(IDENT) ?? [];

/** Anchors an expression depends on, following step ids back to their inputs. */
function anchorsOf(formula: string, inputs: Map<string, any>, steps: Map<string, any>, seen = new Set<string>()): Set<string> {
  const out = new Set<string>();
  for (const id of idents(formula)) {
    if (seen.has(id)) continue;
    seen.add(id);
    const inp = inputs.get(id);
    if (inp?.anchor) out.add(inp.anchor);
    const st = steps.get(id);
    if (st) for (const a of anchorsOf(st.formula, inputs, steps, seen)) out.add(a);
  }
  return out;
}

function textFields(x: any): [string, string][] {
  const t: [string, string][] = [["prompt", x.prompt ?? ""]];
  if (x.type === "case") for (const [k, v] of Object.entries<string>(x.key ?? {})) t.push([`key.${k}`, v]);
  if (x.type === "estimation") {
    for (const [k, d] of Object.entries<any>(x.depths ?? {})) t.push([`depths.${k}.equation`, d.equation ?? ""]);
    t.push(["check.method", x.check?.method ?? ""]);
  }
  if (x.type === "chart") (x.insights ?? []).forEach((ins: any, i: number) => t.push([`insights[${i}].text`, ins.text ?? ""]));
  return t;
}

function knownValues(x: any): number[] {
  const vals: number[] = [];
  for (const i of x.inputs ?? []) vals.push(i.value);
  for (const s of x.steps ?? []) vals.push(s.expected);
  for (const d of Object.values<any>(x.depths ?? {})) for (const s of d.steps ?? []) vals.push(s.expected);
  if (x.reference) vals.push(x.reference.expected);
  if (x.check) vals.push(x.check.expected);
  if (x.type === "chart") {
    vals.push(...Object.values(chartEnv(x.chart)));
    for (const ins of x.insights ?? []) if (ins.expected !== undefined) vals.push(ins.expected);
  }
  return vals;
}

/**
 * REQ-178 and REQ-179.
 * - every anchor id used resolves in SOURCES.md, and its value matches the input within 0.5%;
 * - every figure in a prompt, key, equation, check method or insight resolves to an input (anchored
 *   or marked assumption), a step, the reference or a chart value; otherwise it is an unmarked figure;
 * - a chart says whether its data are anchored or an assumption (the schema requires one);
 * - an anchor that feeds an estimation's tree is not also used by its check.
 */
export function sourceProblems(file: string, x: any, anchors: Map<string, Anchor>, used: Set<string>): NumProblem[] {
  const out: NumProblem[] = [];
  const refs: { field: string; anchor: string; value?: number }[] = [];
  (x.inputs ?? []).forEach((i: any, n: number) => i.anchor && refs.push({ field: `inputs[${n}].anchor`, anchor: i.anchor, value: i.value }));
  if (x.type === "chart" && x.anchor) refs.push({ field: "anchor", anchor: x.anchor });
  for (const r of refs) {
    used.add(r.anchor);
    const a = anchors.get(r.anchor);
    if (!a) {
      out.push({ file, field: r.field, message: `${x.id}: anchor ${r.anchor} is not in content/SOURCES.md` });
      continue;
    }
    const av = Number(a.fields.value!.replace(/,/g, ""));
    if (r.value !== undefined && !near(r.value, av, LEAK_TOL)) {
      out.push({ file, field: r.field, message: `${x.id}: input value ${r.value} does not match anchor ${r.anchor} value ${a.fields.value}` });
    }
  }
  const vals = knownValues(x);
  for (const [field, text] of textFields(x)) {
    for (const f of figuresIn(text)) {
      if (!candidates(f).some((c) => vals.some((v) => near(c, v, LEAK_TOL)))) {
        out.push({ file, field, message: `${x.id}: figure "${f.raw}" is neither anchored nor marked as an assumption (no input, step or chart value matches it)` });
      }
    }
  }
  if (x.type === "estimation") {
    const inputs = new Map<string, any>((x.inputs ?? []).map((i: any) => [i.id, i]));
    const steps = new Map<string, any>();
    for (const d of Object.values<any>(x.depths ?? {})) for (const s of d.steps ?? []) steps.set(s.id, s);
    const tree = new Set<string>();
    for (const s of steps.values()) for (const a of anchorsOf(s.formula, inputs, steps)) tree.add(a);
    if (x.reference) for (const a of anchorsOf(x.reference.formula, inputs, steps)) tree.add(a);
    if (x.check) {
      for (const a of anchorsOf(x.check.formula, inputs, steps)) {
        if (tree.has(a)) out.push({ file, field: "check.formula", message: `estimation ${x.id}: anchor ${a} feeds the tree and is also used by the check (REQ-179)` });
      }
    }
  }
  return out;
}

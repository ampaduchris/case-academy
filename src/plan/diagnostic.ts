// The diagnostic form (spec 10, REQ-120, REQ-121). Pure.
import { applyResult, freshSkills, type SkillMap } from "./skills";

export const PART_KINDS = ["opening", "estimation", "chart", "sprint", "conclusion"] as const;
export type PartKind = (typeof PART_KINDS)[number];

/** Scorer scores are 1 to 5 per dimension; chart and sprint are shares. */
export type PartResult =
  | { kind: "opening"; ask: number; build: number }
  | { kind: "estimation"; compute: number; check: number }
  | { kind: "chart"; share: number }
  | { kind: "sprint"; right: number; total: number }
  | { kind: "conclusion"; conclude: number };

export interface DiagnosticProgress { formId: string; next: number; results: PartResult[] }

export const startProgress = (formId: string): DiagnosticProgress => ({ formId, next: 0, results: [] });

/** Parts are recorded one at a time in the fixed order. */
export function recordPart(p: DiagnosticProgress, r: PartResult): DiagnosticProgress {
  if (r.kind !== PART_KINDS[p.next]) throw new Error(`part out of order: expected ${PART_KINDS[p.next] ?? "none"}, got ${r.kind}`);
  return { ...p, next: p.next + 1, results: [...p.results, r] };
}

const fromScore = (s: number): number => (s - 1) / 4;

/** REQ-121: estimates from part results. A skill that no part measured stays at 0.5, not yet measured. */
export function diagnosticEstimates(results: PartResult[]): SkillMap {
  const set = (m: SkillMap, skill: keyof SkillMap, e: number): SkillMap => ({ ...m, [skill]: { e, measured: true } });
  let m = freshSkills();
  for (const r of results) {
    if (r.kind === "opening") m = set(set(m, "ask", fromScore(r.ask)), "build", fromScore(r.build));
    else if (r.kind === "estimation") m = set(set(m, "compute", fromScore(r.compute)), "check", fromScore(r.check));
    else if (r.kind === "chart") m = set(m, "insight", r.share);
    else if (r.kind === "sprint") m = set(m, "maths", r.total === 0 ? 0 : r.right / r.total);
    else m = set(m, "conclude", fromScore(r.conclude));
  }
  return m;
}

export function finishDiagnostic(p: DiagnosticProgress): SkillMap {
  if (p.next !== PART_KINDS.length) throw new Error("the diagnostic has parts left");
  return diagnosticEstimates(p.results);
}

export { applyResult };

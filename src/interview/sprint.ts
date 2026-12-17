// Maths sprint state (spec 9.1). Pure: the page owns the countdown.
import { formatReference } from "../maths/round";
import { generateSprint, type MathsFamily, type SprintItem } from "../maths/sprint";
import { gradeAnswer } from "../maths/units";

export const SPRINT_LENGTH = 10;
export const SPRINT_ITEM_S = 20;

export type Outcome = "right" | "wrong" | "time";
export interface SprintResult { familyId: string; group: string; outcome: Outcome; ms: number }
export interface Sprint { seed: number; items: SprintItem[]; results: SprintResult[] }

export function newSprint(families: MathsFamily[], seed: number, groups?: string[]): Sprint {
  return { seed, items: generateSprint(families, seed, { groups, n: SPRINT_LENGTH }), results: [] };
}

/** A null answer means the countdown ended. An unparseable answer is wrong (REQ-113). */
export function gradeItem(item: SprintItem, answer: string | null, ms: number): SprintResult {
  const outcome: Outcome = answer === null ? "time" : gradeAnswer(answer, item.reference, item) ? "right" : "wrong";
  return { familyId: item.familyId, group: item.group, outcome, ms };
}

export const record = (sp: Sprint, r: SprintResult): Sprint => ({ ...sp, results: [...sp.results, r] });

export function summarise(sp: Sprint): { right: number; answered: number; medianMs: number | null } {
  const answered = sp.results.filter((r) => r.outcome !== "time").map((r) => r.ms).sort((a, b) => a - b);
  const mid = Math.floor(answered.length / 2);
  const medianMs = answered.length === 0 ? null : answered.length % 2 ? answered[mid]! : (answered[mid - 1]! + answered[mid]!) / 2;
  return { right: sp.results.filter((r) => r.outcome === "right").length, answered: answered.length, medianMs };
}

export function describeResult(item: SprintItem, outcome: Outcome) {
  return { outcome, question: item.question, reference: formatReference(item.reference, item.dp), method: item.method };
}

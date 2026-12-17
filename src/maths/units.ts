// Percent and share families (spec REQ-114).
import { parseAnswer } from "./parse";
import { within } from "./within";

export type Unit = "plain" | "percent" | "share";

/** The answer as a comparable number in the family's unit, or null. */
export function normalise(text: string, unit: Unit): number | null {
  const p = parseAnswer(text);
  if (!p) return null;
  if (unit === "share") return p.percent ? p.value / 100 : p.value;
  return p.value;
}

export function gradeAnswer(text: string, reference: number, family: { unit: Unit; tol: number }): boolean {
  const x = normalise(text, family.unit);
  if (x === null) return false;
  return within(x, reference, family.tol);
}

// Estimation range verdict (spec REQ-015).
import { parseAnswer } from "./parse";

export type Verdict = "within range" | "outside range";

/** max over min of two positive numbers. */
export function ratio(a: number, b: number): number {
  return Math.max(a, b) / Math.min(a, b);
}

export function rangeVerdict(answer: number | string, reference: number, factor = 1.5): Verdict {
  const x = typeof answer === "number" ? answer : plain(answer);
  if (x === null || !Number.isFinite(x) || x <= 0 || !(reference > 0)) return "outside range";
  return ratio(x, reference) <= factor ? "within range" : "outside range";
}

function plain(text: string): number | null {
  const p = parseAnswer(text);
  return p === null ? null : p.value;
}

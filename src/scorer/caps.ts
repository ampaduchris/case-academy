// Caps (spec 8.5). Applied after the rule tables, in the order C1 to C8. A cap lowers a score and never raises one.
import { STAGES, STAGE_DIMENSION, type Dimension, type Scores, type Stage } from "./types";

export interface CapContext {
  kind: "estimation" | "business";
  skipped: Stage[];
  hints: Partial<Record<Stage, number>>;
  c2: boolean;
  c3: boolean;
  c5: boolean;
  c6: boolean;
  c7: boolean;
  c8: boolean;
}

export type Applied = Partial<Record<Dimension, string[]>>;

export function capsMet(ctx: CapContext): string[] {
  const met: string[] = [];
  if (ctx.skipped.length > 0) met.push("C1");
  if (ctx.c2) met.push("C2");
  if (ctx.c3) met.push("C3");
  if (STAGES.some((s) => (ctx.hints[s] ?? 0) > 0)) met.push("C4");
  if (ctx.c5) met.push("C5");
  if (ctx.c6) met.push("C6");
  if (ctx.c7) met.push("C7");
  if (ctx.c8) met.push("C8");
  return met;
}

export function applyCaps(pre: Scores, ctx: CapContext): { scores: Scores; applied: Applied } {
  const scores: Scores = { ...pre };
  const applied: Applied = {};
  const cap = (dim: Dimension, max: number, id: string) => {
    const s = scores[dim];
    if (s === null || s === undefined) return;
    if (s > max) {
      scores[dim] = max;
      (applied[dim] ??= []).push(id);
    }
  };
  for (const st of ctx.skipped) cap(STAGE_DIMENSION[st], 1, "C1");
  if (ctx.c2) cap("compute", 2, "C2");
  if (ctx.c3) cap("conclude", 3, "C3");
  for (const st of STAGES) {
    const h = ctx.hints[st] ?? 0;
    if (h > 0) cap(STAGE_DIMENSION[st], Math.max(1, 5 - h), "C4");
  }
  if (ctx.c5) cap(ctx.kind === "business" ? "drive" : "presence", 3, "C5");
  if (ctx.c6) cap("compute", 2, "C6");
  if (ctx.c7) cap("conclude", 2, "C7");
  if (ctx.c8) {
    cap("compute", 3, "C8");
    cap("conclude", 3, "C8");
  }
  return { scores, applied };
}

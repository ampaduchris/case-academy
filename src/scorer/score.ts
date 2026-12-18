// score(attempt, item) -> scorecard. Pure: no clock, no storage, no network (spec section 8).
import { analyse, evidenceFor, type Analysis } from "./analysis";
import { applyCaps, capsMet, type CapContext } from "./caps";
import { ratio } from "../maths/estimation";
import { CAP_FIXES, CONDITION_FIXES, SPARE_FIXES, STAGE_FIXES } from "./fixes";
import { LEXICON_VERSION } from "./lexicon";
import { CAP_TABLE, EVIDENCE_SIGNALS, RULE_TABLE } from "./rules";
import { validateAttempt } from "./validate";
import { DIMENSIONS, STAGES, STAGE_DIMENSION, type Attempt, type Dimension, type Evidence, type Scorecard, type Scores, type ScorerItem, type Stage } from "./types";

export const SCORER_VERSION = "1.0.3";

export interface Trace {
  /** Scores of the rows 2 to 5 whose conditions hold, before the caps. */
  rowsHolding: Partial<Record<Dimension, number[]>>;
  preCap: Scores;
  capContext: CapContext;
  capsMet: string[];
  ruleIds: string[];
}

export function activeDimensions(attempt: Attempt): Dimension[] {
  if (attempt.kind === "estimation") return ["ask", "build", "compute", "check", "conclude", "presence"];
  return DIMENSIONS.filter((d) => d !== "create" || attempt.flags.brainstorm);
}

function capContext(a: Analysis): CapContext {
  const { attempt, item, segment } = a;
  let c8 = false;
  if (attempt.kind === "estimation" && segment?.lastEstimate && item.reference && item.tolerance) {
    const v = segment.lastEstimate.value;
    if (v > 0 && item.reference > 0) c8 = ratio(v, item.reference) > 3 * item.tolerance;
  }
  return {
    kind: attempt.kind,
    skipped: a.skipped,
    hints: attempt.hints,
    c2: attempt.kind === "estimation" && !a.anyFigureWithReason,
    c3: segment !== null && !segment.hasFigure,
    c5: attempt.overrunS > 0 && a.recAfterClock,
    c6: a.uncorrectedErrors >= 2,
    c7: attempt.flags.gaveUp,
    c8,
  };
}

/** The first unmet condition of the next row up, as a fix sentence. */
function nextUpFix(dim: Dimension, score: number, caps: string[], a: Analysis): string | null {
  if (score >= 5) return null;
  const row = RULE_TABLE[dim].find((r) => r.score === score + 1);
  const unmet = row?.conditions.find((c) => !c.test(a));
  if (unmet) return CONDITION_FIXES[unmet.id] ?? null;
  const cap = caps[0];
  return cap ? (CAP_FIXES[cap] ?? null) : null;
}

export function scoreWithTrace(attempt: Attempt, item: ScorerItem): { scorecard: Scorecard; trace: Trace } {
  validateAttempt(attempt);
  const a = analyse(attempt, item);
  const active = activeDimensions(attempt);
  const rowsHolding: Partial<Record<Dimension, number[]>> = {};
  const pre: Scores = Object.fromEntries(DIMENSIONS.map((d) => [d, null])) as Scores;
  const fired: Partial<Record<Dimension, number>> = {};
  for (const d of active) {
    const holding = RULE_TABLE[d].filter((r) => r.score >= 2 && r.conditions.every((c) => c.test(a))).map((r) => r.score);
    rowsHolding[d] = holding;
    const top = holding.length ? Math.max(...holding) : 1;
    pre[d] = top;
    fired[d] = top;
  }
  const ctx = capContext(a);
  const { scores, applied } = applyCaps(pre, ctx);

  const rules: Scorecard["rules"] = {};
  for (const d of active) {
    let evidence: Evidence[] = evidenceFor(a, EVIDENCE_SIGNALS[d]);
    if (d === "create" && a.ideas && a.brainstormTurn && a.ideas.I > 0) {
      evidence = [{ t: a.brainstormTurn.turn.t, quote: a.brainstormTurn.turn.say.slice(0, 160), signal: "ideas" }];
    }
    const r: NonNullable<Scorecard["rules"][Dimension]> = { rule: `${RULE_TABLE[d][0]!.id.split("-")[0]}-${fired[d]}`, caps: applied[d] ?? [], evidence };
    if (evidence.length === 0) r.note = "no evidence found";
    rules[d] = r;
  }

  // fixes: one per skipped stage, then one per remaining active dimension from the lowest score up
  const fixes: string[] = [];
  for (const s of a.skipped) fixes.push(STAGE_FIXES[s]);
  const covered = new Set<Dimension>(a.skipped.map((s) => STAGE_DIMENSION[s]));
  const remaining = active
    .filter((d) => !covered.has(d))
    .map((d, order) => ({ d, order, s: scores[d]! }))
    .sort((x, y) => x.s - y.s || x.order - y.order);
  for (const { d, s } of remaining) {
    const f = nextUpFix(d, s, applied[d] ?? [], a);
    if (f && !fixes.includes(f)) fixes.push(f);
  }
  for (const s of SPARE_FIXES) fixes.push(s);

  const notes: string[] = [];
  if (attempt.input === "typed") notes.push("typed attempt: Presence uses turn length only");
  if (active.includes("insight") && !a.dataGiven) notes.push("no data was requested");

  const scorecard: Scorecard = {
    schema: 1,
    attemptId: attempt.id,
    scorerVersion: SCORER_VERSION,
    lexiconVersion: LEXICON_VERSION,
    scores,
    rules,
    skipped: [...a.skipped],
    events: attempt.events.map((e) => ({ ...e })),
    fixes: [fixes[0]!, fixes[1]!, fixes[2]!],
    notes,
  };
  const trace: Trace = { rowsHolding, preCap: pre, capContext: ctx, capsMet: capsMet(ctx), ruleIds: Object.values(rules).map((r) => r!.rule) };
  void CAP_TABLE;
  void STAGES;
  return { scorecard, trace };
}

export function score(attempt: Attempt, item: ScorerItem): Scorecard {
  return scoreWithTrace(attempt, item).scorecard;
}

export type { Stage };

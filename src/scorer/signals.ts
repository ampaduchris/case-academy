// Signal detectors (spec 8.2). Pure functions of one candidate turn, the item and the line before it.
import { extractFigures } from "./figures";
import { LEXICON } from "./lexicon";
import { isVagueRequest } from "./vague";
import { matchesAny, normalise, sentences, topicMatches, type Sent } from "./text";
import type { ScorerItem } from "./types";

export const SIGNALS = [
  "restated",
  "clarifying_question",
  "structure",
  "check_in",
  "hypothesis",
  "start_move",
  "request_precise",
  "request_vague",
  "figure_with_reason",
  "maths_spoken",
  "units",
  "method_first",
  "rounding_bias",
  "sanity_check",
  "second_method_or_anchor",
  "gap_reconciled",
  "sensitivity",
  "so_what",
  "next_step",
  "interim_synthesis",
  "recommendation",
  "risk",
  "next_steps_named",
  "error_recovery",
] as const;
export type Signal = (typeof SIGNALS)[number];

export interface DetectCtx {
  item: ScorerItem;
  /** Text of the turn directly before this one, when that turn is the interviewer's. */
  prev?: string;
}

export interface TurnDetection {
  signals: Record<Signal, boolean>;
  /** The sentence (a substring of the turn) that fired each signal. */
  evidence: Partial<Record<Signal, string>>;
  /** Clarification topics matched by the turn's clarifying questions. */
  topics: string[];
  sents: Sent[];
}

const FIG = "[£$€]?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:thousand|million|billion)(?![a-z])|(?:k|bn|m)(?![a-z]))?%?";
export const FIG_SOURCE = FIG;
const OP = LEXICON.op;
const MATHS = new RegExp(`${FIG}[\\s,]*${OP}[\\s,]*${FIG}|${FIG}\\s*(?:=|equals?)\\s*${FIG}`);
const STOP = new Set(
  "times divided multiplied plus minus over is are was were equals equal to and or then which so a an the in at for on of from by with as that this i we it if but not no would will be has have gives give make makes gets get per about roughly around each".split(" "),
);

const test = (re: RegExp | readonly RegExp[], s: string): boolean => (Array.isArray(re) ? (re as readonly RegExp[]).some((r) => r.test(s)) : (re as RegExp).test(s));

function hasUnit(norm: string): boolean {
  for (const f of extractFigures(norm)) {
    if (f.percent) return true;
    const before = norm[f.index - 1];
    if (before && /[£$€]/.test(before)) return true;
    const after = /^\s*([\p{L}][\p{L}'-]*)/u.exec(norm.slice(f.end));
    if (after && after[1]!.length >= 2 && !STOP.has(after[1]!)) return true;
  }
  return false;
}

function structureHit(norm: string): boolean {
  if (test(LEXICON.structure, norm)) return true;
  for (const m of norm.matchAll(LEXICON.structureTimes)) {
    const left = m[1]!;
    const right = m[2]!;
    if (!LEXICON.numberWords.test(left) && !LEXICON.numberWords.test(right) && left !== "is" && left !== "are") return true;
  }
  for (const m of norm.matchAll(LEXICON.structureVerb)) {
    const between = m[1]!;
    const right = m[2]!;
    if (!/\d/.test(between) && !LEXICON.numberWords.test(right) && !LEXICON.pronouns.test(right)) return true;
  }
  return false;
}

function methodFirst(allNorm: string): boolean {
  const i = allNorm.search(/\d/);
  const prefix = i < 0 ? allNorm : allNorm.slice(0, i);
  return LEXICON.methodFirst.test(prefix);
}

export function dataKeywords(item: ScorerItem): string[] {
  return item.data.flatMap((d) => d.keywords);
}

export function detect(say: string, ctx: DetectCtx): TurnDetection {
  const sents = sentences(say);
  const kw = dataKeywords(ctx.item);
  const signals = Object.fromEntries(SIGNALS.map((s) => [s, false])) as Record<Signal, boolean>;
  const evidence: Partial<Record<Signal, string>> = {};
  const topics = new Set<string>();
  const fire = (s: Signal, sent: Sent | undefined) => {
    if (signals[s]) return;
    signals[s] = true;
    if (sent) evidence[s] = sent.orig;
  };
  const allNorm = sents.map((x) => x.norm).join(" ");

  for (const s of sents) {
    const q = s.orig.includes("?");
    const request = q || LEXICON.requestFrame.test(s.norm);
    const dataHit = matchesAny(s.norm, kw);
    const topicHits = ctx.item.topics.filter((t) => topicMatches(s.norm, ctx.item.topics).includes(t.id));
    if (test(LEXICON.restated, s.norm)) fire("restated", s);
    if (LEXICON.announceQuestions.test(s.norm)) fire("clarifying_question", s);
    if (q && topicHits.length > 0 && !dataHit) {
      fire("clarifying_question", s);
      for (const t of topicHits) topics.add(t.id);
    }
    if (structureHit(s.norm)) fire("structure", s);
    if (q && LEXICON.checkIn.test(s.norm)) fire("check_in", s);
    if (test(LEXICON.hypothesis, s.norm)) fire("hypothesis", s);
    if (LEXICON.startMove.test(s.norm)) fire("start_move", s);
    if (request && dataHit) fire("request_precise", s);
    if (request && !dataHit && isVagueRequest(s.norm)) fire("request_vague", s);
    if (LEXICON.reason.test(s.norm) && extractFigures(s.norm).length > 0) fire("figure_with_reason", s);
    if (MATHS.test(s.norm)) fire("maths_spoken", s);
    if (hasUnit(s.norm)) fire("units", s);
    if (test(LEXICON.roundingBias, s.norm)) fire("rounding_bias", s);
    if (LEXICON.sanityCheck.test(s.norm)) fire("sanity_check", s);
    if (test(LEXICON.secondMethod, s.norm)) fire("second_method_or_anchor", s);
    if (test(LEXICON.gap, s.norm)) fire("gap_reconciled", s);
    if (test(LEXICON.sensitivity, s.norm)) fire("sensitivity", s);
    if (test(LEXICON.soWhat, s.norm)) fire("so_what", s);
    if (LEXICON.interim.test(s.norm)) fire("interim_synthesis", s);
    if (test(LEXICON.recommendation, s.norm)) fire("recommendation", s);
    if (test(LEXICON.risk, s.norm)) fire("risk", s);
    if (LEXICON.nextSteps.test(s.norm)) fire("next_steps_named", s);
    if (LEXICON.errorRecovery.test(s.norm)) fire("error_recovery", s);
  }
  if (sents[0] && methodFirst(allNorm) && /\d/.test(allNorm)) fire("method_first", sents[0]);

  // next_step: proposes the next analysis or request, and does not directly follow an interviewer question.
  const followsQuestion = ctx.prev !== undefined && ctx.prev.trim().endsWith("?");
  if (!followsQuestion) {
    const proposal = sents.find((s) => test(LEXICON.nextStep, s.norm));
    if (proposal) fire("next_step", proposal);
    else if (signals.request_precise) fire("next_step", sents.find((s) => s.orig === evidence.request_precise));
  }
  return { signals, evidence, topics: [...topics], sents };
}

/** The signals of one turn. */
export function detectTurn(say: string, ctx: DetectCtx): Record<Signal, boolean> {
  return detect(say, ctx).signals;
}

// Kept for callers that normalise text the same way the detectors do.
export { normalise };

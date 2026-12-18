// One pass over an attempt: signals, figures, stage evidence and the counts the rule tables read.
import { countIdeas, type IdeaCount } from "./create";
import { zeroTime } from "./clock";
import { extractFigures, sameFigure, type Figure } from "./figures";
import { LEXICON, PARAMS } from "./lexicon";
import { findStatements, sameWithin } from "./maths";
import { detect, type Signal, type TurnDetection } from "./signals";
import { clean, countFillers, normalise, sentences, wordCount } from "./text";
import { STAGES, type Attempt, type Evidence, type ScorerItem, type Stage, type Turn } from "./types";

export interface TurnInfo {
  i: number;
  turn: Turn;
  cand: boolean;
  det: TurnDetection;
  figures: Figure[];
  newFigures: Figure[];
  computing: boolean;
  evidence: Set<Stage>;
  words: number;
  /** The first candidate turn after a challenge event. */
  afterChallenge: boolean;
  /** Candidate turn inside a data window (spec 8.4 Insight). */
  dataTurn: boolean;
  /** Spoken statements that are wrong by more than 10%, with the right result. */
  errors: { computed: number; stated: number }[];
}

export interface Segment {
  turns: TurnInfo[];
  text: string;
  sentences: string[];
  firstSentence: string;
  /** Figures after the first sentence, distinct by value. */
  figuresAfterFirst: number;
  hasFigure: boolean;
  lastFigure: Figure | null;
  /** Last figure that is not a percentage: the estimate that cap C8 compares (DEV-014). */
  lastEstimate: Figure | null;
  words: number;
  durationS: number;
  reasons: number;
  answerFirst: boolean;
  risk: boolean;
  nextSteps: boolean;
}

export interface Analysis {
  attempt: Attempt;
  item: ScorerItem;
  infos: TurnInfo[];
  cands: TurnInfo[];
  promptT: number;
  stepAways: { from: number; to: number }[];
  // stages
  evidenceTurns: Record<Stage, TurnInfo[]>;
  skipped: Stage[];
  firstBuildOrCompute: number;
  // ask
  topics: Set<string>;
  lastAsk: TurnInfo | null;
  askEffectiveS: number;
  // build
  structureTurns: TurnInfo[];
  firstStructure: TurnInfo | null;
  structureBeforeCompute: TurnInfo | null;
  firstComputeEvidence: TurnInfo | null;
  buildExtras: { hypothesis: boolean; startMove: boolean; checkIn: boolean; reason: boolean };
  buildFastS: number;
  // drive
  P: number;
  V: number;
  N: number;
  interim: boolean;
  closeUnprompted: boolean;
  // compute
  computingTurns: TurnInfo[];
  uncorrectedErrors: number;
  unitsShare: number;
  finished: boolean;
  methodFirstOk: boolean;
  roundingBias: boolean;
  // check
  unpromptedCheck: boolean;
  unpromptedSecondWithFigure: boolean;
  checkAfterChallengeOnly: boolean;
  gap: boolean;
  sensitivity: boolean;
  // insight
  dataGiven: boolean;
  soWhatAny: boolean;
  soWhatOnData: boolean;
  soWhatTwoItems: boolean;
  soWhatNextStep: boolean;
  benchmark: boolean;
  // create
  ideas: IdeaCount | null;
  brainstormTurn: TurnInfo | null;
  // conclude
  segment: Segment | null;
  // presence
  K: number;
  W: number;
  fillers: number;
  longSilence: boolean;
  hasLongTurn: boolean;
  unrecovered: boolean;
  recoveryOk: boolean;
  eventsFired: number;
  // caps
  recAfterClock: boolean;
  anyFigureWithReason: boolean;
}

const hasSig = (t: TurnInfo, s: Signal) => t.det.signals[s];

function figureSet(texts: string[]): Figure[] {
  return texts.flatMap((t) => extractFigures(normalise(t)));
}

export function analyse(attempt: Attempt, item: ScorerItem): Analysis {
  const turns = attempt.turns;
  const promptT = turns.find((t) => t.who === "interviewer")?.t ?? 0;
  const seen: Figure[] = figureSet([item.prompt]);
  const dataTexts = item.data.map((d) => normalise(d.text));
  const topicAnswers = item.topics.map((t) => normalise(t.answer));
  const practice = attempt.mode === "practice";

  // step-away windows: from the event to the next interviewer turn after the event's own line
  const stepAways = attempt.events
    .filter((e) => e.type === "step-away")
    .map((e) => {
      const own = turns.findIndex((t) => t.who === "interviewer" && t.t >= e.t);
      const next = own >= 0 ? turns.slice(own + 1).find((t) => t.who === "interviewer") : undefined;
      return { from: e.t, to: next ? next.t : e.t + 60 };
    });
  const overlap = (a: number, b: number) => stepAways.reduce((s, w) => s + Math.max(0, Math.min(b, w.to) - Math.max(a, w.from)), 0);

  const challenges = attempt.events.filter((e) => e.type === "challenge");
  const infos: TurnInfo[] = [];
  // data windows
  const windowOpen = { open: false };
  const interviewerGivesData = (t: Turn, idx: number): boolean => {
    const text = normalise(t.say);
    if (dataTexts.some((d) => d && text.includes(d))) return true;
    if (idx === 0 || attempt.format !== "interviewer-led") return false;
    if (topicAnswers.some((a) => a && text.includes(a))) return false;
    return extractFigures(text).length > 0;
  };
  let dataGiven = false;
  const givenAt = new Map<number, number>(); // data item index -> turn index it was given at
  let prevPrevWasData = false;
  const challengeUsed = new Set<number>();

  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i]!;
    const cand = turn.who === "candidate";
    const prevTurn = turns[i - 1];
    const prev = prevTurn && prevTurn.who === "interviewer" ? prevTurn.say : undefined;
    const det = cand ? detect(turn.say, { item, prev }) : detect("", { item });
    const figures = cand ? extractFigures(clean(turn.say)).filter((f) => true) : [];
    const newFigures = figures.filter((f) => !seen.some((s) => sameFigure(s.value, f.value)));
    const asking = det.signals.restated || det.signals.clarifying_question;
    const computing = cand && (det.signals.maths_spoken || (!asking && figures.length >= 2 && newFigures.length >= 1));
    const errors = cand ? findStatements(clean(turn.say)).filter((s) => s.error).map((s) => ({ computed: s.computed, stated: s.stated })) : [];

    let afterChallenge = false;
    if (cand) {
      challenges.forEach((c, k) => {
        if (!challengeUsed.has(k) && turn.t >= c.t) {
          challengeUsed.add(k);
          afterChallenge = true;
        }
      });
    }

    let dataTurn = false;
    if (!cand) {
      // the window stays open across interviewer turns that give no data (spec 8.4, REQ-086)
      if (interviewerGivesData(turn, i)) {
        windowOpen.open = true;
        dataGiven = true;
        const text = normalise(turn.say);
        // candidate-led: the item's own text is given. Interviewer-led: the scripted line carries the item's figures.
        const said = attempt.format === "interviewer-led" ? extractFigures(text) : [];
        dataTexts.forEach((d, k) => {
          if (givenAt.has(k)) return;
          const own = d && text.includes(d);
          const shares = said.length > 0 && figureSet([item.data[k]!.text]).some((x) => said.some((f) => sameFigure(x.value, f.value) && x.percent === f.percent));
          if (own || shares) givenAt.set(k, i);
        });
      }
    } else if (windowOpen.open) {
      dataTurn = true;
      if (det.signals.request_precise || det.signals.request_vague) windowOpen.open = false;
    }
    void prevPrevWasData;

    const evidence = new Set<Stage>();
    if (cand) {
      if (practice && turn.stage) {
        if (wordCount(turn.say) >= 1) evidence.add(turn.stage);
      } else {
        const s = det.signals;
        if (s.clarifying_question || s.restated) evidence.add("Ask");
        if (s.structure) evidence.add("Build");
        if (s.figure_with_reason || s.maths_spoken || (!asking && figures.length >= 2 && newFigures.length >= 1)) evidence.add("Compute");
        if (s.sanity_check || s.second_method_or_anchor) evidence.add("Check");
        if (s.recommendation) evidence.add("Conclude");
      }
    }
    infos.push({ i, turn, cand, det, figures, newFigures, computing, evidence, words: cand ? wordCount(turn.say) : 0, afterChallenge, dataTurn, errors });
    // figures spoken by anyone become "seen" for later turns
    if (!cand) seen.push(...extractFigures(normalise(turn.say)));
  }

  const cands = infos.filter((x) => x.cand);

  // ---- stage evidence ----
  const firstBC = cands.find((c) => c.evidence.has("Build") || c.evidence.has("Compute"));
  const firstBuildOrCompute = firstBC ? firstBC.i : Infinity;
  const evidenceTurns = { Ask: [], Build: [], Compute: [], Check: [], Conclude: [] } as Record<Stage, TurnInfo[]>;
  for (const c of cands) {
    for (const s of c.evidence) {
      if (s === "Ask" && !(practice && c.turn.stage === "Ask") && c.i > firstBuildOrCompute) continue;
      evidenceTurns[s].push(c);
    }
  }
  const skipped = STAGES.filter((s) => evidenceTurns[s].length === 0);

  // ---- ask ----
  const askTurns = evidenceTurns.Ask;
  const topics = new Set<string>();
  for (const a of askTurns) for (const t of a.det.topics) topics.add(t);
  const lastAsk = askTurns.length ? askTurns[askTurns.length - 1]! : null;
  const askEffectiveS = lastAsk ? lastAsk.turn.t - promptT - overlap(promptT, lastAsk.turn.t) : 0;

  // ---- build ----
  const firstComputeEvidence = evidenceTurns.Compute[0] ?? null;
  const structureTurns = cands.filter((c) => hasSig(c, "structure") || (practice && c.turn.stage === "Build" && c.evidence.has("Build")));
  const firstStructure = structureTurns[0] ?? null;
  const structureBeforeCompute = structureTurns.find((s) => !firstComputeEvidence || s.i <= firstComputeEvidence.i) ?? null;
  const buildExtras = { hypothesis: false, startMove: false, checkIn: false, reason: false };
  for (const s of structureTurns.filter((x) => !firstComputeEvidence || x.i <= firstComputeEvidence.i)) {
    if (hasSig(s, "hypothesis")) buildExtras.hypothesis = true;
    if (hasSig(s, "start_move")) buildExtras.startMove = true;
    if (hasSig(s, "check_in")) buildExtras.checkIn = true;
    const nextCand = cands.find((c) => c.i > s.i);
    if (nextCand && hasSig(nextCand, "check_in")) buildExtras.checkIn = true;
    if (/\bbecause\b/.test(clean(s.turn.say)) || /\b(?:second|another) (?:method|approach)\b/.test(clean(s.turn.say))) buildExtras.reason = true;
  }
  const askEnd = lastAsk ? lastAsk.turn.t + (lastAsk.turn.durS ?? 0) : promptT;
  const sRef = structureBeforeCompute ?? firstStructure;
  const buildFastS = sRef ? sRef.turn.t - askEnd - overlap(askEnd, sRef.turn.t) : Infinity;

  // ---- drive ----
  const P = cands.filter((c) => hasSig(c, "request_precise")).length;
  const V = cands.filter((c) => hasSig(c, "request_vague")).length;
  let N: number;
  if (attempt.format === "interviewer-led") N = cands.filter((c) => hasSig(c, "structure") || hasSig(c, "method_first")).length;
  else N = cands.filter((c) => hasSig(c, "next_step")).length;
  const interim = cands.some((c) => hasSig(c, "interim_synthesis"));
  const recTurns = cands.filter((c) => hasSig(c, "recommendation"));
  const lastRec = recTurns[recTurns.length - 1];
  let closeUnprompted = false;
  if (lastRec) {
    let k = lastRec.i - 1;
    while (k >= 0 && turns[k]!.who !== "interviewer") k--;
    closeUnprompted = k < 0 || !LEXICON.askedForRecommendation.test(normalise(turns[k]!.say).toLowerCase());
  }

  // ---- compute ----
  const computingTurns = cands.filter((c) => c.computing);
  const allErrors = cands.flatMap((c) => c.errors.map((e) => ({ ...e, i: c.i })));
  let uncorrectedErrors = 0;
  for (const e of allErrors) {
    const fixed = cands.some(
      (c) => c.i > e.i && hasSig(c, "error_recovery") && c.figures.some((f) => sameWithin(f.value, e.computed) || sameWithin(f.value * (f.percent ? 0.01 : 1), e.computed)),
    );
    if (!fixed) uncorrectedErrors++;
  }
  const unitsShare = computingTurns.length ? computingTurns.filter((c) => hasSig(c, "units")).length / computingTurns.length : 0;

  // ---- conclude segment ----
  let segment: Segment | null = null;
  if (lastRec) {
    const after = cands.filter((c) => c.i >= lastRec.i);
    const kept: TurnInfo[] = [];
    let excluding = false;
    let lastInterviewerIdx = lastRec.i;
    for (const c of after) {
      const between = turns.slice(lastInterviewerIdx + 1, c.i).filter((t) => t.who === "interviewer");
      if (c.i !== lastRec.i && between.length > 0) {
        const q = between[between.length - 1]!;
        excluding = normalise(q.say).endsWith("?");
      }
      lastInterviewerIdx = c.i;
      if (!excluding) kept.push(c);
    }
    segment = buildSegment(kept, attempt);
  }

  const computedFigures = computingTurns.flatMap((c) => c.newFigures);
  const finished = computingTurns.length >= 2 || (segment ? figuresIn(segment).some((f) => computedFigures.some((c) => sameFigure(c.value, f.value))) : false);
  const firstComputing = computingTurns[0];
  const methodFirstOk = Boolean(firstComputing && (hasSig(firstComputing, "method_first") || structureTurns.some((s) => s.i < firstComputing.i)));
  const roundingBias = cands.some((c) => hasSig(c, "rounding_bias"));

  // ---- check ----
  const checkTurns = cands.filter((c) => c.evidence.has("Check") || hasSig(c, "sanity_check") || hasSig(c, "second_method_or_anchor"));
  const unprompted = checkTurns.filter((c) => !c.afterChallenge);
  const unpromptedCheck = unprompted.some((c) => hasSig(c, "sanity_check") || hasSig(c, "second_method_or_anchor"));
  const unpromptedSecondWithFigure = unprompted.some((c) => hasSig(c, "second_method_or_anchor") && c.figures.length > 0);
  const checkAfterChallengeOnly = checkTurns.length > 0 && !unpromptedCheck;
  const gap = cands.some((c) => hasSig(c, "gap_reconciled"));
  const sensitivity = cands.some((c) => hasSig(c, "sensitivity"));

  // ---- insight ----
  const soWhat = cands.filter((c) => hasSig(c, "so_what"));
  const dataFigures = item.data.map((d) => extractFigures(normalise(d.text)));
  // INS-4 (GATE 3.9-C): two data items given before the turn, each matched by a different figure of the turn
  const soWhatTwoItems = soWhat.some((c) => {
    const matches = c.figures.map((f) => [...givenAt].filter(([k, at]) => at < c.i && dataFigures[k]!.some((x) => sameFigure(x.value, f.value) && x.percent === f.percent)).map(([k]) => k));
    return matches.some((a, x) => a.some((ka) => matches.some((b, y) => y !== x && b.some((kb) => kb !== ka))));
  });

  // ---- create ----
  let ideas: IdeaCount | null = null;
  let brainstormTurn: TurnInfo | null = null;
  if (attempt.flags.brainstorm) {
    const b = brainstormAnswer(item, infos);
    ideas = countIdeas(b.text);
    brainstormTurn = b.first;
  }

  // ---- presence ----
  const typed = attempt.input === "typed";
  const dictTurns = cands.filter((c) => (attempt.input === "dictated" ? true : attempt.input === "mixed" ? c.turn.durS !== undefined : false));
  const dictWords = dictTurns.reduce((s, c) => s + c.words, 0);
  const fillerCount = dictTurns.reduce((s, c) => s + countFillers(c.turn.say), 0);
  const fillers = typed || dictWords === 0 ? 0 : (fillerCount / dictWords) * 100;
  const words = cands.map((c) => c.words).sort((a, b) => a - b);
  const W = words.length ? (words.length % 2 ? words[(words.length - 1) / 2]! : (words[words.length / 2 - 1]! + words[words.length / 2]!) / 2) : 0;
  let longSilence = false;
  for (let i = 0; i < turns.length; i++) {
    if (turns[i]!.who !== "interviewer") continue;
    const next = turns.slice(i + 1).find((t) => t.who === "candidate");
    if (!next) continue;
    const gapS = next.t - turns[i]!.t - overlap(turns[i]!.t, next.t);
    if (gapS > PARAMS.longSilenceS) longSilence = true;
  }
  const unrecovered = attempt.events.some((e) => e.recovery === "not recovered");
  let recoveryOk = true;
  for (const e of attempt.events) {
    if (e.type === "skipped-final-ask") continue;
    const r = cands.find((c) => c.turn.t >= e.t);
    if (r && r.words > PARAMS.recoveryWords) recoveryOk = false;
  }

  const firstRec = recTurns[0];
  const recAfterClock = !firstRec || firstRec.turn.t > zeroTime(attempt.clockS, attempt.events);

  return {
    attempt, item, infos, cands, promptT, stepAways,
    evidenceTurns, skipped, firstBuildOrCompute,
    topics, lastAsk, askEffectiveS,
    structureTurns, firstStructure, structureBeforeCompute, firstComputeEvidence, buildExtras, buildFastS,
    P, V, N, interim, closeUnprompted,
    computingTurns, uncorrectedErrors, unitsShare, finished, methodFirstOk, roundingBias,
    unpromptedCheck, unpromptedSecondWithFigure, checkAfterChallengeOnly, gap, sensitivity,
    dataGiven, soWhatAny: soWhat.length > 0, soWhatOnData: soWhat.some((c) => c.dataTurn), soWhatTwoItems,
    soWhatNextStep: cands.some((c) => c.dataTurn && hasSig(c, "so_what") && hasSig(c, "next_step")),
    benchmark: cands.some((c) => LEXICON.benchmark.test(clean(c.turn.say))),
    ideas, brainstormTurn, segment,
    K: cands.filter((c) => hasSig(c, "check_in")).length, W, fillers,
    longSilence, hasLongTurn: cands.some((c) => c.words > 3), unrecovered, recoveryOk, eventsFired: attempt.events.length,
    recAfterClock,
    anyFigureWithReason: cands.some((c) => hasSig(c, "figure_with_reason")),
  };
}

function figuresIn(seg: Segment): Figure[] {
  return seg.turns.flatMap((t) => t.figures);
}

function brainstormAnswer(item: ScorerItem, infos: TurnInfo[]): { text: string; first: TurnInfo | null } {
  const q = item.brainstorm ? normalise(item.brainstorm).toLowerCase() : null;
  const b = q ? infos.findIndex((x) => !x.cand && normalise(x.turn.say).toLowerCase().includes(q)) : -1;
  if (b < 0) {
    // an unprompted list: the candidate turn with most ideas
    let best: TurnInfo | null = null;
    let bestN = 2;
    for (const x of infos) {
      if (!x.cand) continue;
      const n = countIdeas(x.turn.say).I;
      if (n > bestN) {
        best = x;
        bestN = n;
      }
    }
    return { text: best ? best.turn.say : "", first: best };
  }
  const out: TurnInfo[] = [];
  for (let k = b + 1; k < infos.length; k++) {
    const x = infos[k]!;
    if (!x.cand || x.det.signals.recommendation) break;
    out.push(x);
  }
  return { text: out.map((x) => x.turn.say).join("\n"), first: out[0] ?? null };
}

function buildSegment(kept: TurnInfo[], attempt: Attempt): Segment {
  const text = kept.map((k) => k.turn.say).join(" ");
  const sents = kept.flatMap((k) => sentences(k.turn.say));
  const first = sents[0];
  const firstSentence = first?.orig ?? "";
  const answerFirst = Boolean(first && LEXICON.recommendation.some((r) => r.test(first.norm)));
  const allFigs = kept.flatMap((k) => k.figures);
  // figures after the first sentence
  const restNorm = sents.slice(1).map((s) => s.norm).join(" ");
  const restFigs = extractFigures(restNorm);
  const distinct: Figure[] = [];
  for (const f of restFigs) if (!distinct.some((d) => sameFigure(d.value, f.value))) distinct.push(f);
  const lastTurn = kept[kept.length - 1]!;
  const dur = lastTurn.turn.t + (lastTurn.turn.durS ?? 0) - kept[0]!.turn.t;
  // reasons
  let reasons = 0;
  let risk = false;
  let nextSteps = false;
  sents.forEach((s, idx) => {
    const sentRisk = LEXICON.risk.some((r) => r.test(s.norm));
    const sentNext = LEXICON.nextSteps.test(s.norm);
    if (sentRisk) risk = true;
    if (sentNext) nextSteps = true;
    if (idx === 0) {
      const m = /\b(?:because|since)\b(.*)$/.exec(s.norm);
      if (m && !sentRisk && !sentNext) reasons += splitReasonClauses(m[1]!).length;
      return;
    }
    if (sentRisk || sentNext) return;
    const cue = /\b(?:because|since)\b|\breasons?:/.exec(s.norm);
    const body = cue ? s.norm.slice(cue.index + cue[0].length) : s.norm;
    for (const c of splitReasonClauses(body)) {
      if (cue || extractFigures(c).length > 0) reasons++;
    }
  });
  const lastFigure = allFigs.length ? allFigs[allFigs.length - 1]! : null;
  const plainFigs = allFigs.filter((f) => !f.percent);
  const lastEstimate = plainFigs.length ? plainFigs[plainFigs.length - 1]! : null;
  return {
    turns: kept, text, sentences: sents.map((s) => s.orig), firstSentence,
    figuresAfterFirst: distinct.length, hasFigure: allFigs.length > 0, lastFigure, lastEstimate,
    words: wordCount(text), durationS: attempt.input === "typed" ? 0 : dur, reasons, answerFirst, risk, nextSteps,
  };
}

function splitReasonClauses(body: string): string[] {
  return body.split(/;|,\s*(?:and|but)\s+/).map((c) => c.trim()).filter((c) => c.length > 0);
}

export function evidenceFor(a: Analysis, signals: Signal[]): Evidence[] {
  const out: Evidence[] = [];
  for (const s of signals) {
    const hit = a.cands.find((c) => c.det.signals[s] && c.det.evidence[s]);
    if (hit) out.push({ t: hit.turn.t, quote: hit.det.evidence[s]!.slice(0, 160), signal: s });
  }
  return out.sort((x, y) => x.t - y.t);
}

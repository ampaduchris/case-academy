// Rule tables (spec 8.4) and cap definitions (spec 8.5). Normative data: rendered on #/rubric.
import type { Analysis } from "./analysis";
import { PARAMS } from "./lexicon";
import type { Signal } from "./signals";
import type { Dimension } from "./types";

export interface Condition {
  id: string;
  text: string;
  test: (a: Analysis) => boolean;
}
export interface Row {
  id: string;
  dimension: Dimension;
  score: number;
  text: string;
  conditions: Condition[];
}

const c = (id: string, text: string, test: (a: Analysis) => boolean): Condition => ({ id, text, test });
const row = (dimension: Dimension, score: number, text: string, conditions: Condition[]): Row => ({
  id: `${dimension === "insight" ? "INS" : dimension === "create" ? "CRE" : dimension === "conclude" ? "CON" : dimension === "presence" ? "PRE" : dimension === "compute" ? "CMP" : dimension === "check" ? "CHK" : dimension === "drive" ? "DRV" : dimension === "build" ? "BLD" : "ASK"}-${score}`,
  dimension,
  score,
  text,
  conditions,
});
const sig = (a: Analysis, s: Signal) => a.cands.some((x) => x.det.signals[s]);
const led = (a: Analysis) => a.attempt.format === "interviewer-led";

// ---- conditions, shared between rows ----
const ASK = {
  restated: c("ASK-2/restated", "the question is restated", (a) => a.evidenceTurns.Ask.some((x) => x.det.signals.restated)),
  question: c("ASK-3/question", "at least one clarifying question before the first Build or Compute evidence", (a) => a.evidenceTurns.Ask.some((x) => x.det.signals.clarifying_question)),
  topics: c("ASK-4/topics", "at least two clarification topics matched", (a) => a.topics.size >= 2),
  restate5: c("ASK-5/restated", "a turn restates the question", (a) => a.evidenceTurns.Ask.some((x) => x.det.signals.restated)),
  fast: c("ASK-5/fast", "the last Ask turn starts at most 60 seconds after the prompt, step-away time not counted", (a) => a.askEffectiveS <= 60),
};
const BLD = {
  structure: c("BLD-2/structure", "a structure exists", (a) => a.structureTurns.length > 0),
  before: c("BLD-3/structure-before-compute", "a structure comes before the first Compute evidence", (a) => a.structureBeforeCompute !== null),
  extras: c("BLD-4/extras", `at least ${PARAMS.buildExtras} of: hypothesis, start move, check-in, a reason for the split`, (a) => Object.values(a.buildExtras).filter(Boolean).length >= PARAMS.buildExtras),
  hyp: c("BLD-5/hypothesis", "a hypothesis", (a) => a.buildExtras.hypothesis),
  start: c("BLD-5/start-move", "a start move", (a) => a.buildExtras.startMove),
  checkin: c("BLD-5/check-in", "a check-in on the structure", (a) => a.buildExtras.checkIn),
  fast: c("BLD-5/fast", "the structure starts at most 90 seconds after the end of Ask, or after the prompt when Ask is skipped", (a) => a.buildFastS <= 90),
};
const pn = (a: Analysis) => (led(a) ? a.P + a.N : a.P);
const DRV = {
  any: c("DRV-2/any-request", "at least one request", (a) => a.P >= 1 || a.V >= 1),
  precise: c("DRV-3/precise-requests", "a precise request and no more vague than precise requests, or a self-started next step", (a) => (a.P >= 1 && a.P >= a.V) || a.N >= 1),
  two: c("DRV-4/two-precise", "at least two precise requests (or signposted answers in the interviewer-led format)", (a) => pn(a) >= 2),
  ratio: c("DRV-4/ratio", "precise requests at least twice the vague ones", (a) => a.P >= 2 * a.V),
  next: c("DRV-4/next-step", "at least one self-started next step", (a) => a.N >= 1),
  syn: c("DRV-4/synthesis-or-unprompted", "an interim synthesis or a close without being asked", (a) => a.interim || a.closeUnprompted),
  novague: c("DRV-5/no-vague", "no vague request", (a) => a.V === 0),
  next2: c("DRV-5/two-next-steps", "at least two self-started next steps", (a) => a.N >= 2),
  synthesis: c("DRV-5/synthesis", "an interim synthesis", (a) => a.interim),
  close: c("DRV-5/unprompted-close", "a close without being asked", (a) => a.closeUnprompted),
  ontime: c("DRV-5/on-time", "no overrun", (a) => a.attempt.overrunS === 0),
};
const CMP = {
  evidence: c("CMP-2/evidence", "Compute evidence exists", (a) => a.evidenceTurns.Compute.length > 0),
  spoken: c("CMP-3/spoken", "a calculation said aloud", (a) => sig(a, "maths_spoken")),
  errors: c("CMP-3/errors", "at most one uncorrected error", (a) => a.uncorrectedErrors <= 1),
  noerror: c("CMP-4/no-error", "no uncorrected error", (a) => a.uncorrectedErrors === 0),
  units: c("CMP-4/units", `units on at least ${PARAMS.unitsShare * 100}% of computing turns`, (a) => a.unitsShare >= PARAMS.unitsShare),
  finished: c("CMP-4/finished", "the computation is finished", (a) => a.finished),
  method: c("CMP-5/method-first", "the method comes first, or a structure comes before the first computing turn", (a) => a.methodFirstOk),
  rounding: c("CMP-5/rounding", "a rounding bias is named", (a) => a.roundingBias),
};
const CHK = {
  after: c("CHK-2/check-after-challenge", "Check evidence, but no unprompted sanity check or second method", (a) => a.checkAfterChallengeOnly),
  unprompted: c("CHK-3/unprompted-check", "an unprompted sanity check or second method", (a) => a.unpromptedCheck),
  second: c("CHK-4/second-method-with-figure", "an unprompted second method or outside figure, with a figure", (a) => a.unpromptedSecondWithFigure),
  gap: c("CHK-5/gap", "the gap between two results is stated", (a) => a.gap),
  sens: c("CHK-5/sensitivity", "the most sensitive input is named", (a) => a.sensitivity),
};
const INS = {
  data: c("INS-2/data-given", "data was requested", (a) => a.dataGiven),
  sowhat: c("INS-2/so-what", "an implication is stated", (a) => a.soWhatAny),
  ondata: c("INS-3/so-what-on-data", "an implication on a data turn", (a) => a.soWhatOnData),
  two: c("INS-4/two-data-items", "an implication that uses figures from two data items", (a) => a.soWhatTwoItems),
  next: c("INS-5/so-what-next-step", "an implication and the next step on one data turn", (a) => a.soWhatNextStep),
  bench: c("INS-5/benchmark", "a figure compared with a benchmark", (a) => a.benchmark),
};
const CRE = {
  three: c("CRE-2/three-ideas", "at least three ideas", (a) => (a.ideas?.I ?? 0) >= 3),
  four: c("CRE-3/four-ideas", "at least four ideas", (a) => (a.ideas?.I ?? 0) >= 4),
  groups: c("CRE-4/ideas-and-groups", "six ideas in two groups, or four ideas in two groups with a reason for nearly all", (a) => {
    const i = a.ideas;
    return !!i && i.G >= 2 && (i.I >= 6 || (i.I >= 4 && i.R >= i.I - PARAMS.createReasonSlack));
  }),
  seven: c("CRE-5/seven-ideas", "at least seven ideas", (a) => (a.ideas?.I ?? 0) >= 7),
  first: c("CRE-5/groups-first", "two groups, named before the first idea", (a) => !!a.ideas && a.ideas.G >= 2 && a.ideas.groupsFirst),
  reasons: c("CRE-5/reasons", "a reason for nearly every idea", (a) => !!a.ideas && a.ideas.R >= a.ideas.I - PARAMS.createReasonSlack),
};
const CON = {
  rec: c("CON-2/recommendation", "a recommendation", (a) => a.segment !== null),
  noskip: c("CON-2/no-skipped-stage", "no skipped stage", (a) => a.skipped.length === 0),
  reason: c("CON-3/reason", "at least one reason", (a) => (a.segment?.reasons ?? 0) >= 1),
  first: c("CON-4/answer-first", "the answer is in the first sentence", (a) => !!a.segment?.answerFirst),
  two: c("CON-4/two-reasons", "at least two reasons", (a) => (a.segment?.reasons ?? 0) >= 2),
  figure: c("CON-4/figure", "a figure after the first sentence", (a) => (a.segment?.figuresAfterFirst ?? 0) >= 1),
  riskOrNext: c("CON-4/risk-or-next", "a risk or a next step", (a) => !!a.segment && (a.segment.risk || a.segment.nextSteps)),
  figs2: c("CON-5/two-figures", "at least two distinct figures after the first sentence", (a) => (a.segment?.figuresAfterFirst ?? 0) >= 2),
  risk: c("CON-5/risk", "a risk", (a) => !!a.segment?.risk),
  next: c("CON-5/next-steps", "next steps", (a) => !!a.segment?.nextSteps),
  brief: c("CON-5/brief", "at most 60 seconds dictated or 150 words typed", (a) => {
    const s = a.segment;
    if (!s) return false;
    const dictated = s.turns.every((t) => t.turn.durS !== undefined) && a.attempt.input !== "typed";
    return dictated ? s.durationS <= 60 : s.words <= 150;
  }),
};
const PRE = {
  spoke: c("PRE-2/spoke", "a candidate turn of more than three words", (a) => a.hasLongTurn),
  notRambling: c("PRE-2/not-rambling", `fillers at most ${PARAMS.fillersPre2} per 100 dictated words, or an event not recovered, or a long silence`, (a) => a.fillers <= PARAMS.fillersPre2 || a.unrecovered || a.longSilence),
  fillers: c("PRE-3/fillers", `fillers at most ${PARAMS.fillersPre4} per 100 dictated words`, (a) => a.fillers <= PARAMS.fillersPre4),
  events: c("PRE-3/events-recovered", "every fired event is recovered", (a) => !a.unrecovered),
  silence: c("PRE-3/no-long-silence", `no gap of more than ${PARAMS.longSilenceS} seconds`, (a) => !a.longSilence),
  concise: c("PRE-4/concise", `median turn of at most ${PARAMS.medianWords} words`, (a) => a.W <= PARAMS.medianWords),
  checkOrEvent: c("PRE-4/check-ins-or-event", "two check-ins, or at least one event fired", (a) => a.K >= 2 || a.eventsFired > 0),
  two: c("PRE-5/two-check-ins", "at least two check-ins", (a) => a.K >= 2),
  fillers5: c("PRE-5/fillers", `fillers at most ${PARAMS.fillersPre5} per 100 dictated words`, (a) => a.fillers <= PARAMS.fillersPre5),
  short: c("PRE-5/short-recoveries", `recovery turns of at most ${PARAMS.recoveryWords} words`, (a) => a.recoveryOk),
};

const pre3 = [PRE.spoke, PRE.fillers, PRE.events, PRE.silence];
const pre4 = [...pre3, PRE.concise, PRE.checkOrEvent];
const cmp4 = [CMP.spoken, CMP.errors, CMP.noerror, CMP.units, CMP.finished];
const con4 = [CON.rec, CON.reason, CON.first, CON.two, CON.figure, CON.riskOrNext];
const ins3 = [INS.data, INS.ondata];
const ins4 = [...ins3, INS.two];

export const RULE_TABLE: Record<Dimension, Row[]> = {
  ask: [
    row("ask", 1, "no Ask evidence", []),
    row("ask", 2, "the question is restated, with no clarifying question", [ASK.restated]),
    row("ask", 3, "at least one clarifying question before the first Build or Compute evidence", [ASK.question]),
    row("ask", 4, "at least two clarification topics", [ASK.topics]),
    row("ask", 5, "two topics, a restate, and the last Ask turn within 60 seconds of the prompt", [ASK.topics, ASK.restate5, ASK.fast]),
  ],
  build: [
    row("build", 1, "no structure", []),
    row("build", 2, "a structure, but only after the first Compute evidence", [BLD.structure]),
    row("build", 3, "a structure before the first Compute evidence", [BLD.before]),
    row("build", 4, "BLD-3 and at least two extras", [BLD.before, BLD.extras]),
    row("build", 5, "BLD-3, a hypothesis, a start move, a check-in, and a structure within 90 seconds", [BLD.before, BLD.hyp, BLD.start, BLD.checkin, BLD.fast]),
  ],
  drive: [
    row("drive", 1, "no request and no next step", []),
    row("drive", 2, "at least one request", [DRV.any]),
    row("drive", 3, "a precise request and no more vague than precise requests, or a next step", [DRV.precise]),
    row("drive", 4, "two precise requests, vague at most half of precise, a next step, and a synthesis or an unprompted close", [DRV.two, DRV.ratio, DRV.next, DRV.syn]),
    row("drive", 5, "two precise requests, no vague request, two next steps, a synthesis, an unprompted close, and no overrun", [DRV.two, DRV.novague, DRV.next2, DRV.synthesis, DRV.close, DRV.ontime]),
  ],
  compute: [
    row("compute", 1, "no Compute evidence", []),
    row("compute", 2, "Compute evidence exists", [CMP.evidence]),
    row("compute", 3, "a calculation said aloud and at most one uncorrected error", [CMP.spoken, CMP.errors]),
    row("compute", 4, "CMP-3, no uncorrected error, units on 80% of computing turns, and a finished computation", cmp4),
    row("compute", 5, "CMP-4, the method first, and a rounding bias named", [...cmp4, CMP.method, CMP.rounding]),
  ],
  check: [
    row("check", 1, "no Check evidence", []),
    row("check", 2, "Check evidence, but no unprompted sanity check or second method", [CHK.after]),
    row("check", 3, "an unprompted sanity check or second method", [CHK.unprompted]),
    row("check", 4, "an unprompted second method or outside figure, with a figure", [CHK.second]),
    row("check", 5, "CHK-4, the gap between the results, and the most sensitive input", [CHK.second, CHK.gap, CHK.sens]),
  ],
  insight: [
    row("insight", 1, "no implication stated", []),
    row("insight", 2, "an implication, but on no data turn", [INS.data, INS.sowhat]),
    row("insight", 3, "an implication on a data turn", ins3),
    row("insight", 4, "INS-3 and an implication that uses figures from two data items", ins4),
    row("insight", 5, "INS-4, an implication with the next step on a data turn, and a benchmark", [...ins4, INS.next, INS.bench]),
  ],
  create: [
    row("create", 1, "fewer than three ideas", []),
    row("create", 2, "three ideas", [CRE.three]),
    row("create", 3, "at least four ideas", [CRE.four]),
    row("create", 4, "six ideas in two groups, or four in two groups with a reason for nearly all", [CRE.groups]),
    row("create", 5, "seven ideas, two groups named first, and a reason for nearly every idea", [CRE.seven, CRE.first, CRE.reasons]),
  ],
  conclude: [
    row("conclude", 1, "no Conclude evidence, or a recommendation with no reason and a skipped stage", []),
    row("conclude", 2, "a recommendation with no reason, and no skipped stage", [CON.rec, CON.noskip]),
    row("conclude", 3, "a recommendation and at least one reason", [CON.rec, CON.reason]),
    row("conclude", 4, "answer first, two reasons, a figure, and a risk or a next step", con4),
    row("conclude", 5, "CON-4, two figures, a risk, next steps, and brief", [...con4, CON.figs2, CON.risk, CON.next, CON.brief]),
  ],
  presence: [
    row("presence", 1, "fillers above 8 per 100 dictated words, or no candidate turn of more than three words", []),
    row("presence", 2, "fillers at most 8, or an event not recovered, or a long silence", [PRE.spoke, PRE.notRambling]),
    row("presence", 3, "fillers at most 4, every event recovered, and no long silence", pre3),
    row("presence", 4, "PRE-3, a median turn of at most 90 words, and two check-ins or an event fired", pre4),
    row("presence", 5, "PRE-4, two check-ins, fillers at most 2, and recovery turns of at most 40 words", [...pre4, PRE.two, PRE.fillers5, PRE.short]),
  ],
};

export interface CapDef {
  id: string;
  name: string;
  rule: string;
}
export const CAP_TABLE: CapDef[] = [
  { id: "C1", name: "Skipped stage", rule: "A dimension whose stage is skipped scores 1." },
  { id: "C2", name: "Unreasoned estimate", rule: "In an estimation, Compute scores at most 2 when no candidate turn has figure_with_reason." },
  { id: "C3", name: "Conclusion without a figure", rule: "Conclude scores at most 3 when the concluding segment contains no figure." },
  { id: "C4", name: "Hints", rule: "A dimension with a stage scores at most 5 minus the hints logged against that stage, and never below 1." },
  { id: "C5", name: "Overrun", rule: "With overrun and a recommendation after the clock reached zero, or none, Drive scores at most 3; in an estimation Presence scores at most 3." },
  { id: "C6", name: "Uncorrected error", rule: "Two or more uncorrected errors cap Compute at 2." },
  { id: "C7", name: "Gave up", rule: "When the candidate gave up, Conclude scores at most 2." },
  { id: "C8", name: "Far-off estimate", rule: "In an estimation, a final figure more than three times the tolerance factor from the reference caps Compute and Conclude at 3." },
];

/** The signals that count as evidence for each dimension, in the order they are quoted. */
export const EVIDENCE_SIGNALS: Record<Dimension, Signal[]> = {
  ask: ["restated", "clarifying_question"],
  build: ["structure", "hypothesis", "start_move", "check_in"],
  drive: ["request_precise", "next_step", "interim_synthesis", "request_vague"],
  compute: ["method_first", "maths_spoken", "figure_with_reason", "units", "rounding_bias", "error_recovery"],
  check: ["sanity_check", "second_method_or_anchor", "gap_reconciled", "sensitivity"],
  insight: ["so_what", "next_step"],
  create: [],
  conclude: ["recommendation", "risk", "next_steps_named"],
  presence: ["check_in"],
};

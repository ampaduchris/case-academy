import { describe, expect, it } from "vitest";
import { analyse, type Analysis } from "../src/scorer/analysis";
import { limitAfterCut, zeroTime } from "../src/scorer/clock";
import type { Attempt, Turn } from "../src/scorer/types";
import { C, CHECKIN, HYP, I, Q1, RESTATE, STRUCT, att } from "./helpers";

type Opts = Partial<Attempt> & { item?: string };
const run = (turns: Turn[], o: Opts = {}): Analysis => {
  const { attempt, item } = att(turns, o);
  return analyse(attempt, item);
};
const event = (type: string, t: number, recovery = "recovered") => ({ type, t, recovery }) as Attempt["events"][number];
const REC = "My answer is about 120,000 cups.";
const n = (k: number) => Array(k).fill("cafes").join(" ");

describe("step-aways and the clock", () => {
  const away = { events: [event("step-away", 10)] };
  it("[REQ-065] a step-away runs to the interviewer's next line after the one that opens it", () => {
    expect(run([I(10, "One minute."), I(50, "Go on."), C(100, RESTATE)], away).askEffectiveS).toBe(60);
    expect(run([I(10, "One minute."), C(30, "Of course."), I(50, "Go on."), C(100, RESTATE)], away).askEffectiveS).toBe(60);
  });
  it("[REQ-065] a step-away with no later interviewer line lasts 60 seconds", () => {
    expect(run([I(10, "One minute."), C(100, RESTATE)], away).askEffectiveS).toBe(40);
  });
  it("[REQ-065] a challenge is not a step-away", () => {
    expect(run([I(10, "Why?"), I(50, "Go on."), C(100, RESTATE)], { events: [event("challenge", 10)] }).askEffectiveS).toBe(100);
  });
  it("[REQ-066] the structure is timed from the end of a dictated question, less any step-away", () => {
    expect(run([C(10, Q1, { durS: 20 }), C(100, STRUCT)]).buildFastS).toBe(70);
    expect(run([C(10, Q1), I(20, "One minute."), I(60, "Go on."), C(100, STRUCT)], { events: [event("step-away", 20)] }).buildFastS).toBe(50);
    expect(run([C(10, "Okay.")]).buildFastS).toBe(Infinity);
  });
  it("[REQ-073] a silence over 120 seconds counts, less any step-away", () => {
    expect(run([C(121, "Okay.")]).longSilence).toBe(true);
    expect(run([C(120, "Okay.")]).longSilence).toBe(false);
    expect(run([I(10, "One minute."), I(50, "Go on."), C(150, "Okay.")], away).longSilence).toBe(false);
    expect(run([C(10, "Okay."), C(300, "Fine.")]).longSilence).toBe(false);
  });
  it("[REQ-084] time cuts apply in time order, and other events do not move the clock", () => {
    expect(zeroTime(1500, [event("time-cut", 600)])).toBe(1200);
    expect(zeroTime(1500, [event("time-cut", 1000), event("time-cut", 600)])).toBe(1060);
    expect(zeroTime(1500, [event("challenge", 600)])).toBe(1500);
    expect(limitAfterCut(1000, 940)).toBe(1000);
    expect(limitAfterCut(1000, 939)).toBe(999);
  });
});

describe("build and drive readings", () => {
  it("[REQ-066] a check-in in the turn straight after the structure counts, and one after that does not", () => {
    expect(run([C(10, STRUCT), C(20, CHECKIN)]).buildExtras).toEqual({ hypothesis: false, startMove: false, checkIn: true, reason: false });
    expect(run([C(10, STRUCT), C(20, "Okay."), C(30, CHECKIN)]).buildExtras.checkIn).toBe(false);
    expect(run([C(10, CHECKIN), C(20, STRUCT)]).buildExtras.checkIn).toBe(false);
  });
  it("[REQ-066] extras on a structure that comes after the first sum do not count", () => {
    const a = run([C(10, STRUCT), C(20, "40 times 90 is 3,600."), C(30, `${STRUCT} ${HYP}`)]);
    expect(a.buildExtras.hypothesis).toBe(false);
  });
  it("[REQ-067] a close is prompted when the last interviewer line asked for it, whoever spoke since", () => {
    const asked = I(50, "What would you do?");
    expect(run([asked, C(60, REC)]).closeUnprompted).toBe(false);
    expect(run([asked, C(60, "Give me a moment."), C(70, REC)]).closeUnprompted).toBe(false);
    expect(run([asked, C(60, "Okay."), I(65, "Go on."), C(70, REC)]).closeUnprompted).toBe(true);
    expect(run([C(60, "Okay.")]).closeUnprompted).toBe(false);
  });
  it("[REQ-061] in practice an answer typed under Ask counts as Ask even after the structure", () => {
    const turns = [C(10, STRUCT, { stage: "Build" }), C(20, "Fine.", { stage: "Ask" })];
    expect(run(turns, { mode: "practice" }).skipped).toEqual(["Compute", "Check", "Conclude"]);
    expect(run([C(10, STRUCT), C(20, Q1)]).skipped).toEqual(["Ask", "Compute", "Check", "Conclude"]);
  });
});

describe("compute readings", () => {
  const WRONG = "40 times 90 is 3,200.";
  it("[REQ-068] an error is corrected only by a later turn that says so and states the right figure", () => {
    expect(run([C(10, WRONG)]).uncorrectedErrors).toBe(1);
    expect(run([C(10, WRONG), C(20, "Correction, it is 3,600.")]).uncorrectedErrors).toBe(0);
    expect(run([C(10, WRONG), C(20, "Correction, it is 5,000.")]).uncorrectedErrors).toBe(1);
    expect(run([C(10, WRONG), C(20, "It is 3,600.")]).uncorrectedErrors).toBe(1);
    expect(run([C(10, "Correction, it is 3,600."), C(20, WRONG)]).uncorrectedErrors).toBe(1);
  });
  it("[REQ-068] a turn with two figures is a computing turn only when one of them is new", () => {
    const data = I(20, "There are 400 cafés and 250 cups.");
    expect(run([data, C(30, "So 400 cafés and 250 cups.")]).computingTurns).toHaveLength(0);
    expect(run([data, C(30, "So 400 cafés and 260 cups.")]).computingTurns).toHaveLength(1);
    expect(run([C(30, "So 260 cups.")]).computingTurns).toHaveLength(0);
  });
  it("[REQ-068] the method is first when the structure or a method line comes before the first sum", () => {
    const sum = C(20, "40 times 90 is 3,600.");
    expect(run([C(10, "Let me split it into chains and independents."), sum]).methodFirstOk).toBe(true);
    expect(run([C(10, "40 and 90, so 3,600."), C(20, "Let me split it into chains and independents.")]).methodFirstOk).toBe(false);
    expect(run([C(10, STRUCT)]).methodFirstOk).toBe(false);
  });
});

describe("conclusion and presence readings", () => {
  const seg = (say: string, o: Opts = {}) => run([C(60, say)], o).segment!;
  it("[REQ-072] the answer is first only when the first sentence gives it", () => {
    expect(seg(`${REC} The risk is the weather.`)).toMatchObject({ answerFirst: true, firstSentence: REC, risk: true, nextSteps: false, words: 11 });
    expect(seg(`It was a long count. ${REC}`).answerFirst).toBe(false);
  });
  it("[REQ-072] figures after the first sentence count once each", () => {
    expect(seg(`${REC} There are 400 cafés. Each sells 300 cups. Again, 400 cafés.`).figuresAfterFirst).toBe(2);
    expect(seg(REC)).toMatchObject({ figuresAfterFirst: 0, hasFigure: true, reasons: 0 });
  });
  it("[REQ-072] a reason is a clause with a cue or a figure, and not a risk or a next step", () => {
    expect(seg("My answer is 120,000 cups because chains are busy, and offices buy early.").reasons).toBe(2);
    expect(seg(`${REC} Chains sell 300 cups; kiosks sell 100 cups.`).reasons).toBe(2);
    expect(seg(`${REC} The reason: chains are busy.`).reasons).toBe(1);
    expect(seg(`${REC} Chains are busy.`).reasons).toBe(0);
    expect(seg(`${REC} The risk is 20 closures. The next step is 5 visits.`)).toMatchObject({ reasons: 0, risk: true, nextSteps: true });
  });
  it("[REQ-072] an answer to a later question is left out, and a turn after a plain line is kept", () => {
    const words = (line: string) => run([C(60, REC), I(70, line), C(80, "It also rains.")]).segment!.turns.length;
    expect(words("What else?")).toBe(1);
    expect(words("Go on.")).toBe(2);
  });
  it("[REQ-072] a dictated conclusion is timed from its first word to its last", () => {
    const turns = [C(60, REC, { durS: 10 }), C(80, "It also rains.", { durS: 5 })];
    expect(run(turns, { input: "dictated" }).segment!.durationS).toBe(25);
    expect(run(turns).segment!.durationS).toBe(0);
  });
  it("[REQ-073] the median turn length is the middle turn, or the mean of the middle two", () => {
    expect(run([C(10, n(30)), C(20, n(4)), C(30, n(11))]).W).toBe(11);
    expect(run([C(10, n(30)), C(20, n(4)), C(30, n(11)), C(40, n(14))]).W).toBe(12.5);
    expect(run([]).W).toBe(0);
  });
  it("[REQ-073] fillers are counted on dictated turns only", () => {
    const turns = [C(10, `um ${n(9)}`, { durS: 5 }), C(20, `um um ${n(8)}`)];
    expect(run(turns, { input: "dictated" }).fillers).toBeCloseTo(15, 9);
    expect(run(turns, { input: "mixed" }).fillers).toBeCloseTo(10, 9);
    expect(run(turns, { input: "typed" }).fillers).toBe(0);
  });
  it("[REQ-073] a recovery is the first turn at or after the event, at most 40 words", () => {
    const at = (k: number) => run([C(10, n(60)), C(20, n(k))], { events: [event("challenge", 20)] }).recoveryOk;
    expect(at(40)).toBe(true);
    expect(at(41)).toBe(false);
    expect(run([C(10, n(60))], { events: [event("skipped-final-ask", 5)] }).recoveryOk).toBe(true);
  });
  it("[REQ-073] a long turn has more than three words", () => {
    expect(run([C(10, n(3))]).hasLongTurn).toBe(false);
    expect(run([C(10, n(4))]).hasLongTurn).toBe(true);
  });
});

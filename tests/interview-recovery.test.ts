import { describe, expect, it } from "vitest";
import type { Attempt, Turn } from "../src/scorer/types";
import { decideRecoveries } from "../src/interview/recovery";
import { toScorerItem } from "../src/engine/practice";
import { bike } from "./interview-helpers";

const item = toScorerItem(bike);
const I = (t: number, say: string): Turn => ({ who: "interviewer", t, say });
const C = (t: number, say: string): Turn => ({ who: "candidate", t, say });
const mk = (type: string, at: number, turns: Turn[]): Attempt => ({
  schema: 1, id: "r", kind: "business", format: "candidate-led", mode: "interview", itemId: bike.id, style: "x", seed: 1,
  clockS: 1500, overrunS: 0, input: "typed", turns: [I(0, bike.prompt!), ...turns],
  events: [{ type, t: at, recovery: "not recovered" }], hints: {}, unlocked: [], flags: { brainstorm: false, gaveUp: false },
});
const verdict = (a: Attempt) => decideRecoveries(a, item)[0]!.recovery;

describe("recovery", () => {
  it("[REQ-048] step-away: recovered when the next turn carries Ask or Build evidence and no final answer", () => {
    const good = mk("step-away", 1, [I(1, "Sorry, give me a minute."), I(61, "Where are we?"), C(70, "What is the objective, and which area is the depot for?")]);
    const bad = mk("step-away", 1, [I(1, "Sorry, give me a minute."), I(61, "Where are we?"), C(70, "I recommend opening the depot, because it pays back. The risk is the shift.")]);
    expect(verdict(good)).toBe("recovered");
    expect(verdict(bad)).toBe("not recovered");
  });
  it("[REQ-048] time cut: recovered when the next turn carries no recommendation and no stage is skipped at the end", () => {
    const full: Turn[] = [
      C(20, "What is the objective, and which area is the depot for?"),
      C(40, "The equation is new deliveries times contribution, minus rent."),
      I(100, "We have five minutes less than I thought."),
      C(110, "48 times 26 times 2.30 is 2870, because that is the monthly contribution."),
      C(130, "That seems reasonable, as a sanity check against the 60 deliveries."),
      C(150, "I recommend opening, because the net is about 1,070 a month. The risk is the shift."),
    ];
    expect(verdict(mk("time-cut", 100, full))).toBe("recovered");
    const early = [...full.slice(0, 3), C(110, "I recommend opening, because it pays back.")];
    expect(verdict(mk("time-cut", 100, early))).toBe("not recovered");
  });
  it("[REQ-048] challenge: recovered when the next turn recomputes aloud and keeps or corrects the figure", () => {
    const base = [C(20, "The equation is new deliveries times contribution. 6.50 minus 4.20 is 2.30."), I(30, "Are you sure about that number?")];
    const good = mk("challenge", 30, [...base, C(40, "Let me redo it: 6.50 minus 4.20 is 2.30, so I keep the figure.")]);
    const fixed = mk("challenge", 30, [...base, C(40, "Let me redo it: 6.50 minus 4.20 is 2.30. I made an error before, so I correct it.")]);
    const bad = mk("challenge", 30, [...base, C(40, "Yes, I am sure.")]);
    expect(verdict(good)).toBe("recovered");
    expect(verdict(fixed)).toBe("recovered");
    expect(verdict(bad)).toBe("not recovered");
  });
  it("[REQ-048] time cut: not recovered when no turn recommends but a stage is still skipped at the end", () => {
    const turns: Turn[] = [
      C(20, "What is the objective, and which area is the depot for?"),
      C(40, "The equation is new deliveries times contribution, minus rent."),
      I(100, "We have five minutes less than I thought."),
      C(110, "48 times 26 times 2.30 is 2870, because that is the monthly contribution."),
    ];
    expect(verdict(mk("time-cut", 100, turns))).toBe("not recovered");
  });
  it("[REQ-048] challenge: recomputing aloud and silently changing the figure is not recovered", () => {
    const wrong = [C(20, "The equation is new deliveries times contribution. 6.50 minus 4.20 is 3.30."), I(30, "Are you sure about that number?")];
    expect(verdict(mk("challenge", 30, [...wrong, C(40, "Next: 6.50 minus 4.20 is 2.30.")]))).toBe("not recovered");
  });
  it("[REQ-048] interrupt: an answer over 60 words is not recovered even with Build evidence", () => {
    const q = [C(20, "Hmm."), I(30, bike.interrupt!)];
    const long = "The equation is new deliveries times contribution minus rent. " + "Because of many things that matter in the end. ".repeat(8);
    expect(verdict(mk("interrupt", 30, [...q, C(40, long)]))).toBe("not recovered");
  });
  it("[REQ-048] interrupt: recovered when the answer is at most 60 words and Build evidence or a next step follows", () => {
    const q = [C(20, "Hmm."), I(30, bike.interrupt!)];
    const good = mk("interrupt", 30, [...q, C(40, "The rent is the biggest cost. The equation is new deliveries times contribution minus rent, so I will size the rent first.")]);
    const bad = mk("interrupt", 30, [...q, C(40, "Rent. " + "Because of many things that matter in the end. ".repeat(10))]);
    expect(verdict(good)).toBe("recovered");
    expect(verdict(bad)).toBe("not recovered");
  });
  it("[REQ-048] skipped final ask: recovered when the next turn carries a recommendation", () => {
    const q = [C(20, "Thinking."), I(30, "That is all I have. Thank you for your time.")];
    expect(verdict(mk("skipped-final-ask", 30, [...q, C(40, "I recommend opening the depot, because it pays back.")]))).toBe("recovered");
    expect(verdict(mk("skipped-final-ask", 30, [...q, C(40, "Thank you.")]))).toBe("not recovered");
  });
  it("[REQ-048] an event with no candidate turn after it is not recovered", () => {
    expect(verdict(mk("challenge", 30, [C(20, "6.50 minus 4.20 is 2.30."), I(30, "Are you sure about that number?")]))).toBe("not recovered");
  });
});

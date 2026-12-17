import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { C, CHECKIN, I, att, ruleFor, type Case } from "./helpers";
import type { Turn } from "../src/scorer/types";

const words = (n: number, fillers = 0, lead = ""): string => {
  const head = lead ? lead.split(" ") : [];
  const toks = [...head, ...Array(fillers).fill("um"), ...Array(Math.max(0, n - head.length - fillers)).fill("cafes")];
  return toks.slice(0, n).join(" ");
};
/** Dictated attempt: 50-word turns, `fillers` spread over them, the first two carrying a check-in. */
const dictated = (totalWords: number, fillers: number, checkIns = 2): Turn[] => {
  const n = totalWords / 50;
  return Array.from({ length: n }, (_, i) => {
    const mine = Math.floor(fillers / n) + (i < fillers % n ? 1 : 0);
    return C(10 + i * 20, words(50, mine, i < checkIns ? CHECKIN : ""), { durS: 20 });
  });
};
const D = { input: "dictated" as const };
const typedTurn = (t: number, n = 20, lead = "") => C(t, words(n, 0, lead));

const cases: Case[] = [
  ["no turn of more than three words", [C(10, "Okay."), C(20, "Fine.")], {}, "PRE-1"],
  ["boundary: 8.0 fillers per 100 dictated words", dictated(100, 8), D, "PRE-2"],
  ["boundary: 8.1 fillers per 100 dictated words", dictated(1000, 81), D, "PRE-1"],
  ["6 fillers per 100 dictated words", dictated(100, 6), D, "PRE-2"],
  ["boundary: 4.0 fillers per 100 dictated words", dictated(100, 4), D, "PRE-4"],
  ["boundary: 4.1 fillers per 100 dictated words", dictated(1000, 41), D, "PRE-2"],
  ["boundary: 2.0 fillers per 100 dictated words", dictated(100, 2), D, "PRE-5"],
  ["boundary: 2.1 fillers per 100 dictated words", dictated(1000, 21), D, "PRE-4"],
  ["an event that was not recovered", [I(5, "Before you go on: which group has more haircuts?"), typedTurn(10)], { events: [{ type: "interrupt", t: 5, recovery: "not recovered" }] }, "PRE-2"],
  ["boundary: a gap of 121 s to the first turn", [typedTurn(121)], {}, "PRE-2"],
  ["boundary: a gap of 120 s to the first turn", [typedTurn(120)], {}, "PRE-3"],
  ["clear turns, no check-in", [typedTurn(10), typedTurn(30)], {}, "PRE-3"],
  ["boundary: one check-in and no event", [typedTurn(10, 20, CHECKIN), typedTurn(30)], {}, "PRE-3"],
  ["boundary: two check-ins", [typedTurn(10, 20, CHECKIN), typedTurn(30, 20, CHECKIN)], {}, "PRE-5"],
  [
    "one check-in and a recovered event",
    [I(5, "Before you go on: which group has more haircuts?"), typedTurn(10, 20), typedTurn(30, 20, CHECKIN)],
    { events: [{ type: "interrupt", t: 5, recovery: "recovered" }] },
    "PRE-4",
  ],
  [
    "boundary: a recovery turn of 40 words",
    [I(5, "Before you go on: which group has more haircuts?"), typedTurn(10, 40, CHECKIN), typedTurn(30, 20, CHECKIN)],
    { events: [{ type: "interrupt", t: 5, recovery: "recovered" }] },
    "PRE-5",
  ],
  [
    "boundary: a recovery turn of 41 words",
    [I(5, "Before you go on: which group has more haircuts?"), typedTurn(10, 41, CHECKIN), typedTurn(30, 20, CHECKIN)],
    { events: [{ type: "interrupt", t: 5, recovery: "recovered" }] },
    "PRE-4",
  ],
  ["boundary: median of 90 words with two check-ins", [typedTurn(10, 90, CHECKIN), typedTurn(30, 90, CHECKIN), typedTurn(50, 90)], {}, "PRE-5"],
  ["boundary: median of 91 words with two check-ins", [typedTurn(10, 91, CHECKIN), typedTurn(30, 91, CHECKIN), typedTurn(50, 91)], {}, "PRE-3"],
  [
    "a skipped final ask: the recovery turn is exempt from the 40-word limit",
    [I(5, "That is all I have. Thank you for your time."), typedTurn(10, 60, CHECKIN), typedTurn(30, 20, CHECKIN)],
    { format: "interviewer-led", style: "Interviewer-led", events: [{ type: "skipped-final-ask", t: 5, recovery: "recovered" }] },
    "PRE-5",
  ],
];

describe("Presence rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-073] ${name} gives ${want}`, () => {
      expect(ruleFor("presence", turns, opts)).toBe(want);
    });
  }
  it("[REQ-073] a typed attempt says that Presence uses turn length only", () => {
    const { attempt, item } = att([typedTurn(10)]);
    expect(score(attempt, item).notes.some((n) => /typed attempt: Presence uses turn length only/.test(n))).toBe(true);
  });
});

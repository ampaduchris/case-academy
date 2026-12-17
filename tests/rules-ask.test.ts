import { describe, expect, it } from "vitest";
import { C, I, Q1, Q2, RESTATE, STRUCT, ruleFor, type Case } from "./helpers";

const cases: Case[] = [
  ["no Ask evidence", [C(10, "800,000 divided by 2,000 is 400 cafés.")], {}, "ASK-1"],
  ["a restate only", [C(10, RESTATE)], {}, "ASK-2"],
  ["one clarifying question", [C(10, Q1)], {}, "ASK-3"],
  ["two topics, no restate", [C(10, `${Q1} ${Q2}`)], {}, "ASK-4"],
  ["two topics and a restate, at 10 s", [C(10, `${RESTATE} ${Q1} ${Q2}`)], {}, "ASK-5"],
  ["boundary: a restate with one topic", [C(10, `${RESTATE} ${Q1}`)], {}, "ASK-3"],
  ["boundary: a restate with two topics", [C(10, `${RESTATE} ${Q1} ${Q2}`)], {}, "ASK-5"],
  ["boundary: last Ask turn at 60 s", [C(60, `${RESTATE} ${Q1} ${Q2}`)], {}, "ASK-5"],
  ["boundary: last Ask turn at 61 s", [C(61, `${RESTATE} ${Q1} ${Q2}`)], {}, "ASK-4"],
  [
    "a step-away is not counted: 75 s with a 60 s step-away",
    [I(10, "Sorry, give me a minute."), I(70, "Where are we?"), C(75, `${RESTATE} ${Q1} ${Q2}`)],
    { events: [{ type: "step-away", t: 10, recovery: "recovered" }] },
    "ASK-5",
  ],
  [
    "a step-away is not counted: 130 s with a 60 s step-away leaves 70 s",
    [I(10, "Sorry, give me a minute."), I(70, "Where are we?"), C(130, `${RESTATE} ${Q1} ${Q2}`)],
    { events: [{ type: "step-away", t: 10, recovery: "recovered" }] },
    "ASK-4",
  ],
  ["announced questions are a clarifying question but match no topic", [C(10, "Two quick questions before I start.")], {}, "ASK-3"],
  ["a question about no topic is not Ask evidence of a topic", [C(10, "What time does the sun set in Leeds?"), C(20, STRUCT)], {}, "ASK-1"],
];

describe("Ask rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-065] ${name} gives ${want}`, () => {
      expect(ruleFor("ask", turns, opts)).toBe(want);
    });
  }
});

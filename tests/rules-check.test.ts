import { describe, expect, it } from "vitest";
import { C, I, STRUCT, ruleFor, type Case } from "./helpers";

const CALC = "400 times 0.3 is 120 chain outlets.";
const SECOND = "As a second method, 15% of 800,000 people buy one coffee, which is 120,000.";
const challenge = (t: number) => ({ events: [{ type: "challenge", t, recovery: "recovered" as const }] });

const cases: Case[] = [
  ["no Check evidence", [C(10, STRUCT)], {}, "CHK-1"],
  [
    "a check only on the turn after a challenge",
    [C(10, CALC), I(20, "Are you sure about that number?"), C(30, "That seems reasonable, so I keep it.")],
    challenge(20),
    "CHK-2",
  ],
  ["a sanity check with no challenge", [C(10, CALC), C(30, "That seems reasonable.")], {}, "CHK-3"],
  [
    "a sanity check before a challenge is unprompted",
    [C(10, CALC), C(20, "That seems reasonable."), I(30, "Are you sure about that number?"), C(40, "Yes.")],
    challenge(30),
    "CHK-3",
  ],
  ["a second method with a figure", [C(10, SECOND)], {}, "CHK-4"],
  ["a second method with no figure", [C(10, "As a second method, I would use the supply side.")], {}, "CHK-3"],
  [
    "a second method, the gap and the sensitive input",
    [C(10, `${SECOND} The two results are within about 7% of each other. The most sensitive input is the share of people who buy.`)],
    {},
    "CHK-5",
  ],
  ["a gap but no sensitivity", [C(10, `${SECOND} The two results are within about 7% of each other.`)], {}, "CHK-4"],
  ["a sensitivity but no gap", [C(10, `${SECOND} The most sensitive input is the share of people who buy.`)], {}, "CHK-4"],
];

describe("Check rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-069] ${name} gives ${want}`, () => {
      expect(ruleFor("check", turns, opts)).toBe(want);
    });
  }
});

import { describe, expect, it } from "vitest";
import { C, I, loadItem, ruleFor, type Case } from "./helpers";

const B = loadItem("B-B");
const biz = { kind: "business" as const, item: "B-B" };
const U = "40 times £90 is £3,600 per clinic.";
const NOU = "40 times 90 is 3,600.";
const SECOND = "£3,600 minus £2,200 is £1,400 per clinic.";
const E1 = "40 times £90 is £3,200 per clinic.";
const rep = (n: number, withUnits: number): ReturnType<typeof C>[] =>
  Array.from({ length: n }, (_, i) => C(10 + i * 10, i < withUnits ? U : NOU));

const cases: Case[] = [
  ["no figures", [C(10, "I would see whether it makes money.")], biz, "CMP-1"],
  ["figures with no spoken operation", [C(10, "A clinic sees 40 patients and earns 3,600 a day.")], biz, "CMP-2"],
  ["one spoken operation, no units", [C(10, NOU)], biz, "CMP-3"],
  ["two computing turns with units", [C(10, U), C(30, SECOND)], biz, "CMP-4"],
  ["method first and a rounding note", [C(10, `Method: revenue minus cost for one Saturday. ${U}`), C(30, `${SECOND.slice(0, -1)}, rounded down slightly.`)], biz, "CMP-5"],
  ["a method stated, but the rounding bias is not", [C(10, `Method: revenue minus cost for one Saturday. ${U}`), C(30, SECOND)], biz, "CMP-4"],
  ["boundary: a spoken product 10.0% off is not an error", [C(10, "40 times £90 is £3,240 per clinic."), C(30, SECOND)], biz, "CMP-4"],
  ["boundary: a spoken product 10.1% off is an error", [C(10, "40 times £90 is £3,236 per clinic."), C(30, SECOND)], biz, "CMP-3"],
  ["boundary: units on 4 of 5 computing turns", rep(5, 4), biz, "CMP-4"],
  ["boundary: units on 3 of 5 computing turns", rep(5, 3), biz, "CMP-3"],
  ["boundary: one uncorrected error", [C(10, E1), C(30, SECOND)], biz, "CMP-3"],
  ["boundary: two uncorrected errors", [C(10, E1), C(30, "£3,600 minus £2,200 is £1,000 per clinic.")], biz, "CMP-2"],
  ["a corrected error does not count", [C(10, E1), C(30, "Correction: 40 times £90 is £3,600 per clinic."), C(50, SECOND)], biz, "CMP-4"],
  ["boundary: one computing turn", [C(10, U)], biz, "CMP-3"],
  ["boundary: two computing turns", [C(10, U), C(30, SECOND)], biz, "CMP-4"],
  ["one computing turn, but the conclusion states its figure", [C(10, U), C(30, "My recommendation is to open. Each clinic earns £3,600 per Saturday.")], biz, "CMP-4"],
  [
    "two figures read back from the data are not computation",
    [I(5, B.data[0]!.text), I(6, B.data[1]!.text), C(10, "So 40 appointments at £90 each.")],
    biz,
    "CMP-1",
  ],
  [
    "the same turn with one new figure is computation",
    [I(5, B.data[0]!.text), I(6, B.data[1]!.text), C(10, "So 40 appointments at £90 each, which is 3,600.")],
    biz,
    "CMP-2",
  ],
];

describe("Compute rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-068] ${name} gives ${want}`, () => {
      expect(ruleFor("compute", turns, opts)).toBe(want);
    });
  }
});

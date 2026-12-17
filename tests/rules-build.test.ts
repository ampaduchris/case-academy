import { describe, expect, it } from "vitest";
import { C, CHECKIN, HYP, Q1, START, STRUCT, ruleFor, type Case } from "./helpers";

const FULL = `${STRUCT} ${HYP} ${START} ${CHECKIN}`;
const COMPUTE = "800,000 divided by 2,000 is 400 cafés.";

const cases: Case[] = [
  ["no structure", [C(10, COMPUTE)], {}, "BLD-1"],
  ["structure only after computing", [C(10, COMPUTE), C(30, STRUCT)], {}, "BLD-2"],
  ["a plain structure", [C(10, STRUCT)], {}, "BLD-3"],
  ["structure with two extras", [C(10, `${STRUCT} ${HYP} ${START}`)], {}, "BLD-4"],
  ["structure with all extras", [C(10, FULL)], {}, "BLD-5"],
  ["boundary: one extra", [C(10, `${STRUCT} ${HYP}`)], {}, "BLD-3"],
  ["boundary: two extras", [C(10, `${STRUCT} ${START} ${CHECKIN}`)], {}, "BLD-4"],
  ["boundary: structure 90 s after Ask", [C(10, Q1), C(100, FULL)], {}, "BLD-5"],
  ["boundary: structure 91 s after Ask", [C(10, Q1), C(101, FULL)], {}, "BLD-4"],
  ["Ask skipped: structure 90 s after the prompt", [C(90, FULL)], {}, "BLD-5"],
  ["Ask skipped: structure 91 s after the prompt", [C(91, FULL)], {}, "BLD-4"],
  ["a reason for a split counts as an extra", [C(10, `Let me split it into chains and independents, because chains sell more. ${START}`)], {}, "BLD-4"],
  ["an equation named with the verb multiply", [C(10, "Take the number of households and multiply by cars per household."), C(30, COMPUTE)], {}, "BLD-3"],
  ["an equation named with the verb divide", [C(10, "I would divide the population by people per household."), C(30, COMPUTE)], {}, "BLD-3"],
  ["near miss: multiply by a number word names no equation", [C(10, "Then multiply by two for the weekend."), C(30, COMPUTE)], {}, "BLD-1"],
];

describe("Build rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-066] ${name} gives ${want}`, () => {
      expect(ruleFor("build", turns, opts)).toBe(want);
    });
  }
});

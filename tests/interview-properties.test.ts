import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { STYLE_TABLE, advance, planEvents, startSession, takeTurn, type Style } from "../src/interview/engine";
import { detectTurn } from "../src/scorer/signals";
import { toScorerItem } from "../src/engine/practice";
import { bike } from "./interview-helpers";

const styles = Object.keys(STYLE_TABLE) as Style[];
const seedArb = fc.integer({ min: 0, max: 4294967295 });
const bank = [
  "What is the objective?", "Can I see the deliveries and the rent?", "The equation is new deliveries times contribution minus rent.",
  "6.50 minus 4.20 is 2.30.", "Hmm.", "I recommend opening, because it pays back. The risk is the shift.", "Can I see the days?",
  "Carrying on with the figures.", "Are we sure about the area?",
];

describe("scheduler properties", () => {
  it("[REQ-021] [REQ-040] S1: the same style and seed give the same plan", async () => {
    await fc.assert(fc.property(fc.constantFrom(...styles), seedArb, fc.boolean(), (st, seed, on) => {
      expect(planEvents(st, seed, on)).toEqual(planEvents(st, seed, on));
    }));
  });
  it("[REQ-041] S2: with pressure off the plan is empty for every seed", async () => {
    await fc.assert(fc.property(fc.constantFrom(...styles), seedArb, (st, seed) => {
      expect(planEvents(st, seed, false)).toEqual([]);
    }));
  });
  it("[REQ-047] S3: at most one event fires per candidate turn and none after a recommendation", async () => {
    const item = toScorerItem(bike);
    await fc.assert(
      fc.property(fc.constantFrom("time-pressed", "sceptical", "interviewer-led"), seedArb, fc.array(fc.constantFrom(...bank), { minLength: 1, maxLength: 12 }), (st, seed, said) => {
        let s = startSession({ id: "p", item: bike, style: st as Style, seed, pressure: true });
        let t = 0;
        let recommended = false;
        for (const say of said) {
          t += 70;
          s = advance(s, t);
          const before = s.events.length;
          s = takeTurn(s, bike, say, t);
          const fired = s.events.length - before;
          expect(fired).toBeLessThanOrEqual(1);
          if (recommended) expect(fired).toBe(0);
          if (detectTurn(say, { item }).recommendation) recommended = true;
        }
      }),
      { numRuns: 200 },
    );
  });
});

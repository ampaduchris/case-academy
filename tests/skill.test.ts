import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SKILLS, applyResult, freshSkills } from "../src/plan/skills";

describe("skill estimate update", () => {
  it("[REQ-122] from 0.5, results 1, 1, 0 give 0.75, 0.875, 0.4375", () => {
    let m = freshSkills();
    const seen: number[] = [];
    for (const r of [1, 1, 0]) {
      m = applyResult(m, "ask", r);
      seen.push(m.ask.e);
    }
    expect(seen).toEqual([0.75, 0.875, 0.4375]);
  });
  it("[REQ-122] the first result for an unmeasured skill uses the same formula from 0.5 and marks it measured", () => {
    const m = applyResult(freshSkills(), "maths", 0.2);
    expect(m.maths).toEqual({ e: 0.35, measured: true });
    expect(m.ask).toEqual({ e: 0.5, measured: false });
  });
  it("[REQ-122] skills are the eight of REQ-121 in order", () => {
    expect([...SKILLS]).toEqual(["ask", "build", "drive", "compute", "check", "insight", "conclude", "maths"]);
  });
  it("[REQ-122] property P: the estimate stays in 0 to 1", async () => {
    await fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { maxLength: 40 }), (rs) => {
        let m = freshSkills();
        for (const r of rs) m = applyResult(m, "check", r);
        return m.check.e >= 0 && m.check.e <= 1;
      }),
    );
  });
});

import { describe, expect, it } from "vitest";
import { freshSkills, level, skillRows, weakest, type SkillMap } from "../src/plan/skills";

const withE = (o: Partial<Record<string, number>>): SkillMap => {
  const m = freshSkills();
  for (const [k, e] of Object.entries(o)) (m as Record<string, { e: number; measured: boolean }>)[k] = { e: e!, measured: true };
  return m;
};

describe("skill map", () => {
  it("[REQ-123] level is round(e * 5) on 0 to 5", () => {
    expect([0, 0.1, 0.3, 0.5, 0.69, 0.7, 1].map(level)).toEqual([0, 1, 2, 3, 3, 4, 5]);
  });
  it("[REQ-123] rows carry the level and whether the skill is measured, in the order of REQ-121", () => {
    const rows = skillRows(withE({ ask: 1 }));
    expect(rows.map((r) => r.skill)).toEqual(["ask", "build", "drive", "compute", "check", "insight", "conclude", "maths"]);
    expect(rows[0]).toEqual({ skill: "ask", level: 5, measured: true });
    expect(rows[1]).toEqual({ skill: "build", level: 3, measured: false });
  });
  it("[REQ-123] the two weakest are the lowest e, ties in the order of REQ-121", () => {
    expect(weakest(withE({ compute: 0.1, check: 0.2 }))).toEqual(["compute", "check"]);
    expect(weakest(freshSkills())).toEqual(["ask", "build"]);
    expect(weakest(withE({ maths: 0.1, ask: 0.1, build: 0.1 }))).toEqual(["ask", "build"]);
  });
});

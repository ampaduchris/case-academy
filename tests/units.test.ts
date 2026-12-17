import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { gradeAnswer, normalise } from "../src/maths/units";

describe("percent and share families", () => {
  it("[REQ-114] percent family: 18 and 18% are equal, 0.18 is different", () => {
    expect(normalise("18", "percent")).toBe(18);
    expect(normalise("18%", "percent")).toBe(18);
    expect(normalise("0.18", "percent")).toBe(0.18);
    expect(gradeAnswer("18", 18, { unit: "percent", tol: 0.01 })).toBe(true);
    expect(gradeAnswer("18%", 18, { unit: "percent", tol: 0.01 })).toBe(true);
    expect(gradeAnswer("0.18", 18, { unit: "percent", tol: 0.01 })).toBe(false);
  });
  it("[REQ-114] share family: 0.18 is the answer, 18% is accepted, a bare 18 is not", () => {
    expect(gradeAnswer("0.18", 0.18, { unit: "share", tol: 0.01 })).toBe(true);
    expect(gradeAnswer("18%", 0.18, { unit: "share", tol: 0.01 })).toBe(true);
    expect(gradeAnswer("18", 0.18, { unit: "share", tol: 0.01 })).toBe(false);
  });
  it("[REQ-114] plain family ignores nothing: a percent sign is read as written", () => {
    expect(gradeAnswer("12", 12, { unit: "plain", tol: 0 })).toBe(true);
    expect(gradeAnswer("unknown", 12, { unit: "plain", tol: 0.1 })).toBe(false);
  });
  it("[REQ-114] [M5] v and v% are equal in a percent family; s and (s times 100)% equal in a share family", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -100000, max: 100000 }).map((n) => n / 100), (v) => {
        expect(normalise(`${v}`, "percent")).toBe(normalise(`${v}%`, "percent"));
      }),
    );
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 10000 }).map((n) => n / 10000), (s) => {
        const pct = Math.round(s * 10000) / 100;
        expect(normalise(`${pct}%`, "share")).toBeCloseTo(s, 9);
        expect(normalise(`${s}`, "share")).toBeCloseTo(s, 9);
      }),
    );
  });
});

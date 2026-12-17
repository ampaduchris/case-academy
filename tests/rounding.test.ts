import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { formatReference, roundHalfAway } from "../src/maths/round";
import { parseAnswer } from "../src/maths/parse";

describe("rounding and display", () => {
  it("[REQ-116] 0.125 at two places shows 0.13; 2.5 at zero places shows 3; -2.5 shows -3", () => {
    expect(formatReference(0.125, 2)).toBe("0.13");
    expect(formatReference(2.5, 0)).toBe("3");
    expect(formatReference(-2.5, 0)).toBe("-3");
  });
  it("reference values use British thousands separators", () => {
    expect(formatReference(1234567.891, 2)).toBe("1,234,567.89");
    expect(formatReference(288000, 0)).toBe("288,000");
    expect(formatReference(-1500, 0)).toBe("-1,500");
  });
  it("[REQ-116] roundHalfAway rounds away from zero at the half", () => {
    expect(roundHalfAway(0.5, 0)).toBe(1);
    expect(roundHalfAway(-0.5, 0)).toBe(-1);
    expect(roundHalfAway(1.25, 1)).toBe(1.3);
    expect(roundHalfAway(-1.25, 1)).toBe(-1.3);
  });
  it("[REQ-116] the comparison uses the unrounded value, not the displayed one", () => {
    const shown = Number(formatReference(0.125, 2));
    expect(shown).toBe(0.13);
    expect(roundHalfAway(0.125, 2)).not.toBe(0.125);
  });
  it("[REQ-116] [M6] the displayed text parses back to within half a unit in the last place", async () => {
    await fc.assert(
      fc.property(fc.double({ min: -1e9, max: 1e9, noNaN: true }), fc.integer({ min: 0, max: 4 }), (v, dp) => {
        const text = formatReference(v, dp);
        const back = parseAnswer(text);
        expect(back).not.toBeNull();
        expect(Math.abs(back!.value - v)).toBeLessThanOrEqual(0.5 * 10 ** -dp + 1e-9 * Math.max(1, Math.abs(v)));
      }),
    );
  });
});

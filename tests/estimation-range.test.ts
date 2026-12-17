import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { ratio, rangeVerdict } from "../src/maths/estimation";

describe("estimation range", () => {
  it("[REQ-015] at factor 1.5 and reference 300, 200 and 450 are within; 199.9 and 450.1 outside", () => {
    expect(rangeVerdict(200, 300, 1.5)).toBe("within range");
    expect(rangeVerdict(450, 300, 1.5)).toBe("within range");
    expect(rangeVerdict(199.9, 300, 1.5)).toBe("outside range");
    expect(rangeVerdict(450.1, 300, 1.5)).toBe("outside range");
  });
  it("[REQ-015] zero, negative and unparseable answers are outside range", () => {
    expect(rangeVerdict(0, 300, 1.5)).toBe("outside range");
    expect(rangeVerdict(-5, 300, 1.5)).toBe("outside range");
    expect(rangeVerdict("abc", 300, 1.5)).toBe("outside range");
    expect(rangeVerdict("450", 300, 1.5)).toBe("within range");
    expect(rangeVerdict("4.5k", 300, 1.5)).toBe("outside range");
  });
  it("[REQ-015] the default factor is 1.5", () => {
    expect(rangeVerdict(450, 300)).toBe("within range");
    expect(rangeVerdict(451, 300)).toBe("outside range");
  });
  it("[REQ-015] ratio is max over min", () => {
    expect(ratio(200, 300)).toBeCloseTo(1.5);
    expect(ratio(300, 200)).toBeCloseTo(1.5);
  });
  it("[REQ-015] [M7] swapping answer and reference leaves the verdict unchanged", async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: 0.001, max: 1e9, noNaN: true }),
        fc.double({ min: 0.001, max: 1e9, noNaN: true }),
        fc.double({ min: 1, max: 10, noNaN: true }),
        (a, r, f) => {
          expect(rangeVerdict(a, r, f)).toBe(rangeVerdict(r, a, f));
        },
      ),
    );
  });
});

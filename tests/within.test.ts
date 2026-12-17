import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { within } from "../src/maths/within";

/** Property M2 (spec 9.2). */
const m2 = () =>
  fc.property(
    fc.double({ min: 1, max: 1e7, noNaN: true }),
    fc.boolean(),
    fc.double({ min: 0.001, max: 0.5, noNaN: true }),
    fc.double({ min: 0, max: 1, noNaN: true }),
    (mag, neg, tol, frac) => {
      const a = neg ? -mag : mag;
      // d stops tol * 1e-9 short of the edge (DEV-016): the margin, at least abs(a) * 1e-12, covers the
      // rounding of a * (1 + d), at most about 4.4e-16 * abs(a). The exact edge is the REQ-112 unit case.
      const dIn = (neg ? -1 : 1) * tol * frac * (1 - 1e-9);
      expect(within(a * (1 + dIn), a, tol)).toBe(true);
      const dOut = tol + 1e-6 + 1e-4;
      expect(within(a * (1 + dOut), a, tol)).toBe(false);
      expect(within(a * (1 - dOut), a, tol)).toBe(false);
    },
  );

describe("within", () => {
  it("[REQ-112] a 288000 and tol 0.01: 285120 and 290880 are right, 285119 and 290881 wrong", () => {
    expect(within(285120, 288000, 0.01)).toBe(true);
    expect(within(290880, 288000, 0.01)).toBe(true);
    expect(within(285119, 288000, 0.01)).toBe(false);
    expect(within(290881, 288000, 0.01)).toBe(false);
  });
  it("[REQ-112] a of 0 accepts only abs(x) up to 1e-4", () => {
    expect(within(0, 0, 0.01)).toBe(true);
    expect(within(0.0001, 0, 0.5)).toBe(true);
    expect(within(-0.0001, 0, 0.5)).toBe(true);
    expect(within(0.00011, 0, 0.5)).toBe(false);
  });
  it("[REQ-112] [M2] accepts a*(1+d) for abs(d) up to tol and rejects abs(d) above tol + 1e-6", async () => {
    await fc.assert(m2());
  });
  it("[REQ-112] [M2] replays CI seed -351165308: no false rejection at the tolerance edge", async () => {
    await fc.assert(m2(), { seed: -351165308, numRuns: 200 });
  });
});

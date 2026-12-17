import { describe, expect, it } from "vitest";
import { chartScore } from "../src/engine/practice";

describe("chart score", () => {
  it("[REQ-017] 3 of 4 ticks gives 0.75", () => {
    expect(chartScore([true, true, true, false])).toBe(0.75);
  });
  it("[REQ-017] no ticks gives 0 and all ticks gives 1", () => {
    expect(chartScore([false, false, false])).toBe(0);
    expect(chartScore([true, true])).toBe(1);
  });
  it("[REQ-017] a set with no expected insights scores 0, not NaN", () => {
    expect(chartScore([])).toBe(0);
  });
});

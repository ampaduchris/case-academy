import { describe, expect, it } from "vitest";
import { drillResult } from "../src/plan/drills";

describe("drill result", () => {
  it("[REQ-124] ticks divided by list length", () => {
    expect(drillResult(2, 4)).toBe(0.5);
    expect(drillResult(0, 4)).toBe(0);
    expect(drillResult(4, 4)).toBe(1);
    expect(drillResult(3, 4)).toBe(0.75);
  });
  it("[REQ-124] an empty tick-list scores 0", () => {
    expect(drillResult(0, 0)).toBe(0);
  });
});

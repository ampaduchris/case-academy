import { describe, expect, it } from "vitest";
import { DEPTHS, canReveal, depthOf } from "../src/engine/practice";

describe("practice estimation", () => {
  it("[REQ-014] offers two depths: 30 seconds and 3 minutes", () => {
    expect(DEPTHS.map((d) => [d.id, d.seconds])).toEqual([["quick", 30], ["full", 180]]);
    expect(depthOf("quick").label).toBe("30 seconds");
    expect(depthOf("full").label).toBe("3 minutes");
  });
  it("[REQ-016] the reference and tree stay hidden until a figure is submitted or the candidate gives up", () => {
    expect(canReveal({ submitted: false, gaveUp: false })).toBe(false);
    expect(canReveal({ submitted: true, gaveUp: false })).toBe(true);
    expect(canReveal({ submitted: false, gaveUp: true })).toBe(true);
  });
});

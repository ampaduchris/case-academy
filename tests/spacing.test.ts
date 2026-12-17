import { describe, expect, it } from "vitest";
import { applySpacing, MIN_MS, type DrillState } from "../src/plan/drills";

const NOW = 1_000_000;
const at = (step: number): DrillState => ({ step, dueAt: 0, done: false });

describe("spacing", () => {
  it("[REQ-125] 0.59 resets the step to 0 and is due in 8 minutes", () => {
    expect(applySpacing(at(1), 0.59, NOW)).toEqual({ step: 0, dueAt: NOW + 8 * MIN_MS, done: false });
  });
  it("[REQ-125] 0.6 leaves the step and is due in 30 minutes", () => {
    expect(applySpacing(at(1), 0.6, NOW)).toEqual({ step: 1, dueAt: NOW + 30 * MIN_MS, done: false });
    expect(applySpacing(at(0), 0.6, NOW)).toEqual({ step: 0, dueAt: NOW + 30 * MIN_MS, done: false });
  });
  it("[REQ-125] 0.84 leaves the step and is due in 30 minutes", () => {
    expect(applySpacing(at(0), 0.84, NOW)).toEqual({ step: 0, dueAt: NOW + 30 * MIN_MS, done: false });
  });
  it("[REQ-125] 0.85 raises the step to 1 and is due in 90 minutes", () => {
    expect(applySpacing(at(0), 0.85, NOW)).toEqual({ step: 1, dueAt: NOW + 90 * MIN_MS, done: false });
  });
  it("[REQ-125] 0.85 at step 1 marks the drill done at step 2", () => {
    const s = applySpacing(at(1), 0.85, NOW);
    expect(s.step).toBe(2);
    expect(s.done).toBe(true);
  });
  it("[REQ-125] an unseen drill starts at step 0", () => {
    expect(applySpacing(undefined, 1, NOW)).toEqual({ step: 1, dueAt: NOW + 90 * MIN_MS, done: false });
    expect(applySpacing(undefined, 0, NOW)).toEqual({ step: 0, dueAt: NOW + 8 * MIN_MS, done: false });
  });
});

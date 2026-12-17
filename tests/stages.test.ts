import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { C, I, att } from "./helpers";

describe("stages", () => {
  it("[REQ-060] a final number with a computation only lists Ask, Build and Check as skipped", () => {
    const { attempt, item } = att([
      C(6, "Leeds has about 800,000 people and maybe a quarter of them buy a coffee, so 200,000 cups."),
      C(24, "No, I would go with 200,000."),
    ]);
    expect(score(attempt, item).skipped).toEqual(["Ask", "Build", "Check"]);
  });
  it("[REQ-060] skipped stages come in stage order", () => {
    const { attempt, item } = att([C(10, "I would go with 100,000.")]);
    expect(score(attempt, item).skipped).toEqual(["Ask", "Build", "Compute", "Check"]);
  });
  it("[REQ-060] an attempt with every stage lists none", () => {
    const { attempt, item } = att([
      C(10, "Do we count only cafés?"),
      C(20, "Here is the equation: number of cafés times cups per café."),
      C(40, "800,000 divided by 2,000 is 400 cafés, because a neighbourhood supports one or two."),
      C(60, "That seems reasonable."),
      C(80, "My answer is about 100,000 cups, because 400 cafés at 250 cups each gives 100,000."),
    ]);
    expect(score(attempt, item).skipped).toEqual([]);
  });
  it("[REQ-061] a question after the structure leaves Ask skipped", () => {
    const { attempt, item } = att([
      C(10, "Here is the equation: number of cafés times cups per café."),
      I(15, "Go ahead."),
      C(30, "Do we count only cafés?"),
      C(50, "800,000 divided by 2,000 is 400 cafés, because a neighbourhood supports one or two."),
    ]);
    expect(score(attempt, item).skipped).toContain("Ask");
    expect(score(attempt, item).scores.ask).toBe(1);
  });
  it("[REQ-061] the same question before the structure counts as Ask", () => {
    const { attempt, item } = att([
      C(10, "Do we count only cafés?"),
      C(30, "Here is the equation: number of cafés times cups per café."),
    ]);
    expect(score(attempt, item).skipped).not.toContain("Ask");
    expect(score(attempt, item).scores.ask).toBe(3);
  });
  it("[REQ-060] in a practice case a stage with an answer is evidence whatever its words", () => {
    const { attempt, item } = att(
      [
        C(10, "ok", { stage: "Ask" }),
        C(20, "fine", { stage: "Build" }),
        C(30, "so", { stage: "Compute" }),
        C(40, "yes", { stage: "Check" }),
        C(50, "done", { stage: "Conclude" }),
      ],
      { mode: "practice", style: null },
    );
    expect(score(attempt, item).skipped).toEqual([]);
  });
});

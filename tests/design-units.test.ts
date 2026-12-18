import { describe, expect, it } from "vitest";
import { assumedFigures } from "../src/ui/assume";
import { segments } from "../src/ui/mark";
import { axis } from "../src/ui/Chart";

const inputs = [
  { id: "shops", value: 12, assumption: true },
  { id: "rev", value: 400000, assumption: true },
  { id: "growth", value: 0.2, assumption: true },
  { id: "pop", value: 68265209, anchor: "A-001" },
];

describe("the assumption mark reads only the shown text", () => {
  it("[REQ-178] names each figure that equals an assumed input, as written, as a percentage too", () => {
    expect(assumedFigures("12 shops, £400,000 each, 20% higher.", inputs)).toEqual(["12", "£400,000", "20%"]);
  });
  it("[REQ-178] leaves an anchored input and a figure that matches nothing unmarked", () => {
    expect(assumedFigures("The population is 68,265,209 and 13 shops.", inputs)).toEqual([]);
  });
  it("[REQ-178] names a figure once however often it appears, and a comma after it is not part of it", () => {
    expect(assumedFigures("12, then 12 again, and 12.", inputs)).toEqual(["12"]);
  });
  it("[REQ-178] gives nothing when the item declares no input", () => {
    expect(assumedFigures("12 shops", undefined)).toEqual([]);
  });
});

describe("the marked transcript splits overlapping quotes at their edges", () => {
  it("[REQ-090] no word appears twice and each span knows its dimensions", () => {
    const text = "One two three four five.";
    const out = segments(text, [
      { dim: "ask", at: [0, 13] },
      { dim: "build", at: [4, 18] },
    ]);
    expect(out.map((s) => s.text).join("")).toBe(text);
    expect(out.map((s) => [s.text, s.dims])).toEqual([
      ["One ", ["ask"]],
      ["two three", ["ask", "build"]],
      [" four", ["build"]],
      [" five.", []],
    ]);
  });
});

describe("chart axis", () => {
  it("[REQ-017] takes at most five steps of 1, 2 or 5 times a power of ten, from zero", () => {
    expect(axis(130)).toEqual({ step: 50, top: 150 });
    expect(axis(52)).toEqual({ step: 20, top: 60 });
    expect(axis(5)).toEqual({ step: 1, top: 5 });
    for (const m of [0.3, 7, 99, 1234, 98765]) {
      const { step, top } = axis(m);
      expect(top / step).toBeLessThanOrEqual(5);
      expect(top).toBeGreaterThanOrEqual(m);
    }
  });
});

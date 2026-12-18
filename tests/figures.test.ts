import { describe, expect, it } from "vitest";
import { extractFigures, sameFigure } from "../src/scorer/figures";

const vals = (s: string) => extractFigures(s).map((f) => f.value);

describe("figures", () => {
  const cases: [string, number[]][] = [
    ["in 2024", []],
    ["2,024 units", [2024]],
    ["1. revenue", []],
    ["in 1899 and 1900", [1899]],
    ["by 2100 or 2101", [2101]],
    ["about 800,000 people", [800000]],
    ["14 million bicycles", [14000000]],
    ["1.5 billion", [1500000000]],
    ["3 thousand", [3000]],
    ["250k", [250000]],
    ["2m", [2000000]],
    ["4bn", [4000000000]],
    ["a 6% rate", [6]],
    ["16.2 minus 15.0", [16.2, 15]],
    ["40 times 90 is 3,600", [40, 90, 3600]],
    ["first. 2. second", []],
    ["£1.2 million", [1200000]],
    ["no numbers here", []],
    ["0.15 of 800,000", [0.15, 800000]],
    ["the 2,000 gyms and 750 of them", [2000, 750]],
    ["£2,500,000 in 2024.", [2500000]],
    ["2.5 in 1950", [2.5]],
    ["2000k, 1950% and 20000", [2000000, 1950, 20000]],
    ["12. revenue; 3. costs", []],
    ["a12 and 5mm", [5]],
  ];
  for (const [text, want] of cases) {
    it(`[REQ-057] "${text}" gives ${JSON.stringify(want)}`, () => {
      expect(vals(text)).toEqual(want);
    });
  }
  it("[REQ-070] two figures read the same when they differ only by thousands, millions or billions", () => {
    expect(sameFigure(16.2, 16_200_000)).toBe(true);
    expect(sameFigure(16_200_000, 16.2)).toBe(true);
    expect(sameFigure(0, 0)).toBe(true);
    expect(sameFigure(16.2, 162)).toBe(false);
    expect(sameFigure(16.2, 16_200_001)).toBe(false);
  });
  it("[REQ-057] marks percent figures", () => {
    const f = extractFigures("a 6% rate and 40 units");
    expect(f.map((x) => x.percent)).toEqual([true, false]);
  });
});

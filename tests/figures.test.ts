import { describe, expect, it } from "vitest";
import { extractFigures } from "../src/scorer/figures";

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
  ];
  for (const [text, want] of cases) {
    it(`[REQ-057] "${text}" gives ${JSON.stringify(want)}`, () => {
      expect(vals(text)).toEqual(want);
    });
  }
  it("[REQ-057] marks percent figures", () => {
    const f = extractFigures("a 6% rate and 40 units");
    expect(f.map((x) => x.percent)).toEqual([true, false]);
  });
});

import { describe, expect, it } from "vitest";
import { findStatements, sameWithin } from "../src/scorer/maths";

// Each row: what the candidate says, the true result and the stated result of every sum found.
const cases: [string, string, [computed: number, stated: number][]][] = [
  ["times", "40 times 90 is 3,600", [[3600, 3600]]],
  ["multiplied by", "40 multiplied by 90 equals 3,600", [[3600, 3600]]],
  ["the sign x", "40 x 90 = 3,600", [[3600, 3600]]],
  ["the sign ×", "40 × 90 gives 3,600", [[3600, 3600]]],
  ["divided by", "800 divided by 20 is 40", [[40, 40]]],
  ["over", "800 over 20 makes 40", [[40, 40]]],
  ["the sign ÷", "800 ÷ 20 comes to 40", [[40, 40]]],
  ["the sign /", "800 / 20 is 40", [[40, 40]]],
  ["plus", "30 plus 12 is 42", [[42, 42]]],
  ["the sign +", "30 + 12 is 42", [[42, 42]]],
  ["minus", "30 minus 12 is 18", [[18, 18]]],
  ["three numbers, read left to right", "10 plus 5 times 2 is 30", [[30, 30]]],
  ["a scale word and a currency sign", "£2 million divided by 4 is £500k", [[500000, 500000]]],
  ["a percentage", "200 times 15% is 30", [[30, 30]]],
  ["a result reused in the next sum", "40 times 90 is 3,600 minus 600 is 3,000", [[3600, 3600], [3000, 3000]]],
  ["linking words between the numbers", "40 and then times 90 is about 3,600", [[3600, 3600]]],
  ["'about' with no comma does not state a result", "40 times 90 about 3,600", []],
  ["a comma with no 'about' does not state a result", "40 times 90, 3,600", []],
  ["a full stop ends the sum", "40 times 90. That is 3,600", []],
  ["another word breaks the sum", "40 times 90 patients is 3,600", []],
  ["a number with no operation is not a sum", "90 is 3,600", []],
  ["two operations in a row are not a sum", "40 times plus 90 is 3,600", []],
  ["an operation with no second number is not a sum", "40 times is 3,600", []],
  ["a division by nought is not a sum", "40 divided by 0 is 3,600", []],
  ["an operation with no first number is not a sum", "times 90 is 3,600", []],
  ["a comma after a number does not join it to the next word", "40 times 90, about 3,200", [[3600, 3200]]],
];

describe("spoken sums", () => {
  for (const [name, said, want] of cases) {
    it(`[REQ-068] ${name}: "${said}"`, () => {
      expect(findStatements(said).map((s) => [s.computed, s.stated])).toEqual(want);
    });
  }
  it("[REQ-068] a sum more than 10% from the true result is an error, and a shift by thousands is not", () => {
    const err = (s: string) => findStatements(s).map((x) => x.error);
    expect(err("40 times 90 is 3,960")).toEqual([false]);
    expect(err("40 times 90 is 3,961")).toEqual([true]);
    expect(err("16,200 times 1,000 is 16.2")).toEqual([false]);
    expect(err("20 minus 20 is 0")).toEqual([false]);
    expect(err("20 minus 20 is 5")).toEqual([true]);
    expect(sameWithin(-95, -100)).toBe(true);
    expect(sameWithin(95, -100)).toBe(false);
  });
});

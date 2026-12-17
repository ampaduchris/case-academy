import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { parseAnswer } from "../src/maths/parse";

describe("answer parser", () => {
  const ok: [string, number, boolean][] = [
    ["288000", 288000, false],
    ["288,000", 288000, false],
    ["288 000", 288000, false],
    ["1,234,567.89", 1234567.89, false],
    ["0.18", 0.18, false],
    [".5", 0.5, false],
    ["£1,200", 1200, false],
    ["$ 40", 40, false],
    ["€3.50", 3.5, false],
    ["18%", 18, true],
    ["18 %", 18, true],
    ["12k", 12000, false],
    ["12K", 12000, false],
    ["2.5m", 2500000, false],
    ["3bn", 3000000000, false],
    ["4 thousand", 4000, false],
    ["1.2 Million", 1200000, false],
    ["7 billion", 7000000000, false],
    ["  42  ", 42, false],
    ["-5", -5, false],
    ["£2m", 2000000, false],
  ];
  for (const [text, value, percent] of ok) {
    it(`[REQ-113] "${text}" parses to ${value}${percent ? " percent" : ""}`, () => {
      expect(parseAnswer(text)).toEqual({ value, percent });
    });
  }
  const bad = ["", "abc", "12 apples", "1,2,3x", "NaN", "Infinity", "1e5", "12%%", "£", "1..2", "--4", "twelve", "12 k k"];
  for (const text of bad) {
    it(`[REQ-113] "${text}" is unparseable, not thrown`, () => {
      expect(parseAnswer(text)).toBeNull();
    });
  }
  it("[REQ-113] [M3] a finite number with separators, a currency sign or a percent sign parses back", async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: -1e9, max: 1e9, noNaN: true }).map((n) => Math.round(n * 100) / 100),
        fc.constantFrom("none", "comma", "pound", "dollar", "percent"),
        (n, style) => {
          const abs = Math.abs(n);
          const [int, frac] = abs.toFixed(2).split(".");
          const grouped = (int ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
          const body = style === "none" ? abs.toFixed(2) : `${grouped}.${frac}`;
          const sign = n < 0 ? "-" : "";
          const text = style === "pound" ? `${sign}£${body}` : style === "dollar" ? `${sign}$${body}` : style === "percent" ? `${sign}${body}%` : `${sign}${body}`;
          const got = parseAnswer(text);
          expect(got).not.toBeNull();
          expect(got!.value).toBeCloseTo(n, 6);
          expect(got!.percent).toBe(style === "percent");
        },
      ),
    );
  });
  it("[REQ-113] [M4] any string gives a finite number or unparseable and never throws", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: "binary" }), fc.constantFrom("1e999", "9".repeat(400), "Infinity", "-Infinity", "NaN")), (s) => {
        const got = parseAnswer(s);
        if (got !== null) {
          expect(Number.isFinite(got.value)).toBe(true);
        }
      }),
      { numRuns: 500 },
    );
  });
});

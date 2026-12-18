import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { evalFormula, generateItem, generateSprint, type MathsFamily } from "../src/maths/sprint";

const DIR = join(new URL("..", import.meta.url).pathname, "content", "maths");
const families = (): MathsFamily[] =>
  readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as MathsFamily);

// Independent recomputation: a hand-written function per sample family.
const INDEPENDENT: Record<string, (p: Record<string, number>) => number> = {
  "mf-margin-change": (p) => (p.revenue! * p.marginPct!) / 100,
  "mf-share-of-total": (p) => p.part! / p.total!,
  "mf-price-after-discount": (p) => (p.price! * (100 - p.discPct!)) / 100,
  "mf-reverse-percentage": (p) => (p.newPrice! * 100) / (100 + p.risePct!),
  "mf-growth-next-year": (p) => (p.revenue! * (100 + p.growthPct!)) / 100,
  "mf-compound-two-years": (p) => p.start! * (1 + p.growthPct! / 100) ** 2,
  "mf-percent-change": (p) => ((p.newSales! - p.oldSales!) / p.oldSales!) * 100,
  "mf-breakeven-units": (p) => p.fixed! / (p.price! - p.varCost!),
  "mf-rate-per-hour": (p) => p.units! / p.hours!,
  "mf-capacity-utilisation": (p) => (p.used! / p.capacity!) * 100,
  "mf-output-total": (p) => p.perHour! * p.hours! * p.days!,
  "mf-weighted-average": (p) => (p.n1! * p.p1! + p.n2! * p.p2!) / (p.n1! + p.n2!),
};

describe("sprint generation", () => {
  it("[REQ-111] there are at least twelve families, each with an independent recomputation", () => {
    const fam = families();
    expect(fam.length).toBeGreaterThanOrEqual(12);
    for (const f of fam) expect(INDEPENDENT[f.id], f.id).toBeTypeOf("function");
  });
  it("[REQ-111] [M1] reference equals an independent recomputation; same seed gives equal items", async () => {
    const fam = families();
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.integer({ min: 0, max: fam.length - 1 }), (seed, k) => {
        const f = fam[k]!;
        const a = generateItem(f, seed);
        const b = generateItem(f, seed);
        expect(a).toEqual(b);
        expect(a.reference).toBeCloseTo(INDEPENDENT[f.id]!(a.params), 9);
        for (const [name, v] of Object.entries(a.params)) {
          expect(Number.isInteger(v), `${f.id}.${name}`).toBe(true);
        }
      }),
    );
  });
  it("[REQ-111] a sprint is ten items and the same seed gives the same ten questions and references", () => {
    const fam = families();
    const s1 = generateSprint(fam, 12345);
    const s2 = generateSprint(fam, 12345);
    const s3 = generateSprint(fam, 12346);
    expect(s1).toHaveLength(10);
    expect(s1).toEqual(s2);
    expect(s1.map((i) => i.question)).not.toEqual(s3.map((i) => i.question));
  });
  it("[REQ-111] a question shows every drawn value and leaves no placeholder", () => {
    for (const f of families()) {
      for (const seed of [1, 2, 3]) {
        const item = generateItem(f, seed);
        const want = Object.entries(item.params).reduce((q, [k, v]) => q.split(`{${k}}`).join(String(v)), f.question);
        expect(item.question, f.id).toBe(want);
        expect(item.question, f.id).not.toMatch(/[{}]|undefined/);
      }
    }
  });
  it("[REQ-111] drawn values stay in range, sit on a step, and reach both ends", () => {
    const f: MathsFamily = { ...families()[0]!, question: "{a} {b}", formula: "a + b", params: { a: { min: 10, max: 30, step: 10 }, b: { min: 1, max: 3 } } };
    const drawn = Array.from({ length: 200 }, (_, seed) => generateItem(f, seed).params);
    expect([...new Set(drawn.map((p) => p.a!))].sort((x, y) => x - y)).toEqual([10, 20, 30]);
    expect([...new Set(drawn.map((p) => p.b!))].sort((x, y) => x - y)).toEqual([1, 2, 3]);
  });
  it("[REQ-111] a sprint repeats no family until all are used, varies the order by seed, and ignores the order of the files", () => {
    const fam = families().slice(0, 12);
    const ids = (seed: number, list = fam, n = 12) => generateSprint(list, seed, { n }).map((i) => i.familyId);
    expect(new Set(ids(5)).size).toBe(12);
    expect(new Set(ids(5, fam, 24).slice(12)).size).toBe(12);
    expect(ids(5)).not.toEqual(ids(6));
    expect(ids(5)).not.toEqual([...ids(5)].sort());
    expect(ids(5, [...fam].reverse())).toEqual(ids(5));
    expect(new Set(Array.from({ length: 60 }, (_, s) => ids(s)[0])).size).toBe(12);
    expect(generateSprint(fam, 5, { groups: ["no such group"] })).toEqual([]);
  });
  it("[REQ-111] two items of one family in a sprint draw different values", () => {
    const f = families().find((x) => x.id === "mf-growth-next-year")!;
    const items = generateSprint([f], 5);
    expect(items).toHaveLength(10);
    expect(new Set(items.map((i) => i.question)).size).toBeGreaterThan(5);
  });
  it("[REQ-111] a sprint with chosen groups draws only from them", () => {
    const fam = families();
    const g = fam[0]!.group;
    const s = generateSprint(fam, 7, { groups: [g] });
    expect(s.every((i) => i.group === g)).toBe(true);
  });
  it("[REQ-111] the formula evaluator handles operators, brackets and names, and rejects anything else", () => {
    expect(evalFormula("a * (b + 2) / 4 - 1", { a: 8, b: 3 })).toBe(9);
    expect(evalFormula("-a + 10", { a: 4 })).toBe(6);
    expect(() => evalFormula("a + c", { a: 1 })).toThrow(/c/);
    expect(() => evalFormula("process.exit()", {})).toThrow();
    expect(() => evalFormula("1 / 0", {})).toThrow(/finite/);
    expect(evalFormula("2.25 * 4 ", {})).toBe(9);
    expect(evalFormula("+3 - -2", {})).toBe(5);
    expect(evalFormula("20 - 5 - 3", {})).toBe(12);
    expect(() => evalFormula("2 +", {})).toThrow(/ends early/);
    expect(() => evalFormula("(2 + 1", {})).toThrow(/missing \)/);
    expect(() => evalFormula("(2 1)", {})).toThrow(/missing \)/);
    expect(() => evalFormula("2 * )", {})).toThrow(/unexpected \)/);
    expect(() => evalFormula("2 3", {})).toThrow(/unexpected token/);
    expect(() => evalFormula("2 ^ 3", {})).toThrow(/unexpected character at 1/);
  });
});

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
  });
});

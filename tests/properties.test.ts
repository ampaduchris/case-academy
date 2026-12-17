import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { applyCaps, score, scoreWithTrace } from "../src/scorer";
import { loadItem } from "./helpers";
import { arbAttempt } from "./arb";

const ACTIVE_EST = ["ask", "build", "compute", "check", "conclude", "presence"];
const ACTIVE_BUS = ["ask", "build", "drive", "compute", "check", "insight", "conclude", "presence"];
const ALL = ["ask", "build", "drive", "compute", "check", "insight", "create", "conclude", "presence"];
const activeOf = (a: { kind: string; flags: { brainstorm: boolean } }) =>
  a.kind === "estimation" ? ACTIVE_EST : a.flags.brainstorm ? [...ACTIVE_BUS, "create"] : ACTIVE_BUS;

describe("scorer properties", () => {
  it("[REQ-051] [K1] score is deterministic and leaves its inputs unchanged", async () => {
    await fc.assert(
      fc.property(arbAttempt, (a) => {
        const item = loadItem(a.itemId);
        const before = JSON.stringify([a, item]);
        const one = score(a, item);
        const two = score(a, item);
        expect(two).toEqual(one);
        expect(JSON.stringify([a, item])).toBe(before);
      }),
      { numRuns: 300 },
    );
  });
  it("[REQ-052] [K2] scores are integers 1 to 5 on active dimensions and null elsewhere, one rule id each", async () => {
    await fc.assert(
      fc.property(arbAttempt, (a) => {
        const card = score(a, loadItem(a.itemId));
        const rules = card.rules as Record<string, { rule: string } | undefined>;
        const active = activeOf(a);
        for (const d of ALL) {
          const s = (card.scores as Record<string, number | null>)[d];
          if (active.includes(d)) {
            expect(Number.isInteger(s) && s! >= 1 && s! <= 5, `${d}=${s}`).toBe(true);
            expect(rules[d]?.rule).toMatch(/^[A-Z]{3}-[1-5]$/);
          } else {
            expect(s).toBeNull();
            expect(rules[d]).toBeUndefined();
          }
        }
        expect(Object.keys(card.rules).sort()).toEqual([...active].sort());
      }),
      { numRuns: 300 },
    );
  });
  it("[REQ-074] [K4] exactly one rule fires per active dimension and it is the highest row that holds", async () => {
    await fc.assert(
      fc.property(arbAttempt, (a) => {
        const { scorecard, trace } = scoreWithTrace(a, loadItem(a.itemId));
        const rules = scorecard.rules as Record<string, { rule: string }>;
        const holdingBy = trace.rowsHolding as Record<string, number[]>;
        const preCap = trace.preCap as Record<string, number | null>;
        for (const d of activeOf(a)) {
          const holding = holdingBy[d]!;
          const top = holding.length ? Math.max(...holding) : 1;
          expect(rules[d]!.rule.endsWith(`-${top}`), `${d}: ${rules[d]!.rule} vs ${top}`).toBe(true);
          expect(preCap[d]).toBe(top);
        }
      }),
      { numRuns: 300 },
    );
  });
  it("[REQ-085] [K5] a cap never raises a score and applying the caps twice equals once", async () => {
    await fc.assert(
      fc.property(arbAttempt, (a) => {
        const { scorecard, trace } = scoreWithTrace(a, loadItem(a.itemId));
        const preCap2 = trace.preCap as Record<string, number | null>;
        for (const d of activeOf(a)) {
          expect(scorecard.scores[d as keyof typeof scorecard.scores]!).toBeLessThanOrEqual(preCap2[d]!);
        }
        const once = applyCaps(trace.preCap, trace.capContext);
        const twice = applyCaps(once.scores, trace.capContext);
        expect(twice.scores).toEqual(once.scores);
        expect(once.scores).toEqual(
          Object.fromEntries(Object.entries(scorecard.scores)),
        );
      }),
      { numRuns: 300 },
    );
  });
  it("[REQ-091] [K6] every evidence quote is a substring of the candidate turn at its time, at most 160 characters", async () => {
    await fc.assert(
      fc.property(arbAttempt, (a) => {
        const card = score(a, loadItem(a.itemId));
        for (const r of Object.values(card.rules)) {
          for (const e of r.evidence) {
            expect(e.quote.length).toBeLessThanOrEqual(160);
            const turns = a.turns.filter((t) => t.who === "candidate" && t.t === e.t);
            expect(turns.some((t) => t.say.includes(e.quote)), `${e.signal} at ${e.t}: ${e.quote}`).toBe(true);
          }
        }
      }),
      { numRuns: 300 },
    );
  });
});

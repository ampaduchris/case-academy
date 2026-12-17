import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { readFileSync } from "node:fs";
import { SIGNALS, detectTurn, type Signal } from "../src/scorer/signals";
import { loadItem } from "./helpers";

interface Example {
  say: string;
  item: string;
  prev?: string;
}
type Fixture = Record<string, { positive: Example[]; negative: Example[] }>;

const FIX = JSON.parse(readFileSync(new URL("./fixtures/signals.json", import.meta.url), "utf8")) as Fixture;
const run = (e: Example, s: Signal): boolean => detectTurn(e.say, { item: loadItem(e.item), prev: e.prev })[s];

describe("signal fixtures", () => {
  it("[REQ-055] the fixture covers all 24 signals with at least 192 examples", () => {
    expect(SIGNALS).toHaveLength(24);
    expect(Object.keys(FIX).sort()).toEqual([...SIGNALS].sort());
    const n = Object.values(FIX).reduce((a, v) => a + v.positive.length + v.negative.length, 0);
    expect(n).toBeGreaterThanOrEqual(192);
  });
  for (const s of SIGNALS) {
    const f = FIX[s]!;
    it(`[REQ-055] ${s}: at least four positive and four negative examples`, () => {
      expect(f.positive.length).toBeGreaterThanOrEqual(4);
      expect(f.negative.length).toBeGreaterThanOrEqual(4);
    });
    it(`[REQ-055] ${s}: the context-dependent signals carry the item and the preceding turn`, () => {
      if (s === "clarifying_question" || s === "request_precise" || s === "next_step") {
        for (const e of [...f.positive, ...f.negative]) expect(e.item).toBeTruthy();
      }
      if (s === "next_step") for (const e of [...f.positive, ...f.negative]) expect(e.prev).toBeTruthy();
    });
    f.positive.forEach((e, i) =>
      it(`[REQ-055] ${s} positive ${i + 1}: ${e.say.slice(0, 50)}`, () => {
        expect(run(e, s)).toBe(true);
      }),
    );
    f.negative.forEach((e, i) =>
      it(`[REQ-055] ${s} negative ${i + 1}: ${e.say.slice(0, 50)}`, () => {
        expect(run(e, s)).toBe(false);
      }),
    );
  }
  it("[REQ-055] request_vague and request_precise never both hold, and neither holds on an unmatched request", () => {
    const item = loadItem("B-B");
    const r = detectTurn("Can I see the staff turnover?", { item });
    expect(r.request_precise).toBe(false);
    expect(r.request_vague).toBe(false);
    for (const f of [FIX.request_precise!, FIX.request_vague!]) {
      for (const e of [...f.positive, ...f.negative]) {
        const d = detectTurn(e.say, { item: loadItem(e.item), prev: e.prev });
        expect(d.request_precise && d.request_vague).toBe(false);
      }
    }
  });
});

describe("signal invariance", () => {
  const all: Example[] = Object.values(FIX).flatMap((v) => [...v.positive, ...v.negative]);
  const noise = (s: string, mask: boolean[], runs: number[]): string => {
    let k = 0;
    const cased = [...s].map((ch, i) => (mask[i % mask.length] ? ch.toUpperCase() : ch.toLowerCase())).join("");
    const swapped = cased.replace(/'/g, () => (mask[k++ % mask.length] ? "’" : "'")).replace(/’/g, (m) => (runs[k++ % runs.length]! % 2 ? "'" : m));
    return swapped.replace(/ /g, () => " ".repeat(1 + (runs[k++ % runs.length]! % 3)));
  };
  it("[REQ-056] [K3] case, apostrophe style and white space runs change no signal", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...all),
        fc.array(fc.boolean(), { minLength: 1, maxLength: 12 }),
        fc.array(fc.nat(), { minLength: 1, maxLength: 12 }),
        fc.constantFrom("", " ", "  ", "\t", "\n "),
        (e, mask, runs, pad) => {
          const item = loadItem(e.item);
          const base = detectTurn(e.say, { item, prev: e.prev });
          const prevNoisy = e.prev === undefined ? undefined : e.prev;
          const noisy = detectTurn(pad + noise(e.say, mask, runs) + pad, { item, prev: prevNoisy });
          expect(noisy).toEqual(base);
        },
      ),
      { numRuns: 600 },
    );
  });
  it("[REQ-056] a curly apostrophe reads as a straight one", () => {
    const item = loadItem("E-A");
    expect(detectTurn("I’d start from the demand side.", { item }).start_move).toBe(true);
    expect(detectTurn("I'd start from the demand side.", { item }).start_move).toBe(true);
  });
});

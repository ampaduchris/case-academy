import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { loadGolden, loadItem } from "./helpers";

// Tuning suite. The hold-out suite is in calibration-holdout.test.ts and is run once, as the exit test.
describe("calibration, tuning set", () => {
  const set = loadGolden("tuning");
  it("[REQ-101] the tuning set has 20 transcripts", () => {
    expect(set).toHaveLength(20);
  });
  for (const g of set) {
    it(`[REQ-101] ${g.id} (${g.level}, ${g.itemId}): every cell is in band`, () => {
      const card = score(g, loadItem(g.itemId));
      const rules = card.rules as Record<string, { rule: string; caps: string[] } | undefined>;
      const out: string[] = [];
      for (const [d, [lo, hi]] of Object.entries(g.expected)) {
        const s = (card.scores as Record<string, number | null>)[d];
        if (s === null || s === undefined || s < lo! || s > hi!) out.push(`${d} ${s} (${rules[d]?.rule}${rules[d]?.caps.length ? "+" + rules[d]!.caps.join("+") : ""}) not in [${lo},${hi}]`);
      }
      expect(out, `${g.id}`).toEqual([]);
    });
  }
});

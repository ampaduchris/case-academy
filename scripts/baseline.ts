// Calibration baseline (spec REQ-104): every golden cell's band, score, rule id and caps.
// Not run directly by Node: it imports the scorer, so it runs under Vitest.
// Regenerate with `npm run baseline`, which sets WRITE_BASELINE=1 for tests/baseline.test.ts.
import { scoreWithTrace } from "../src/scorer";
import { loadGolden, loadItem } from "../tests/helpers";

/** Set to true by hand when a hold-out result was used to change the scorer (spec 8.7, process rule 4). */
export const HOLDOUT_SEEN = false;

export interface BaselineCell {
  id: string;
  set: "tuning" | "holdout";
  dimension: string;
  band: [number, number];
  score: number;
  rule: string;
  caps: string[];
  error: number;
}

export function buildBaseline() {
  const cells: BaselineCell[] = [];
  let scorerVersion = "";
  let lexiconVersion = "";
  for (const set of ["tuning", "holdout"] as const) {
    for (const g of loadGolden(set)) {
      const { scorecard } = scoreWithTrace(g, loadItem(g.itemId));
      scorerVersion = scorecard.scorerVersion;
      lexiconVersion = scorecard.lexiconVersion;
      for (const [dimension, band] of Object.entries(g.expected)) {
        const score = (scorecard.scores as Record<string, number>)[dimension]!;
        const rule = (scorecard.rules as Record<string, { rule: string; caps: string[] }>)[dimension]!;
        const error = score > band[1] ? score - band[1] : score < band[0] ? score - band[0] : 0;
        cells.push({ id: g.id, set, dimension, band, score, rule: rule.rule, caps: rule.caps, error });
      }
    }
  }
  const stat = (set: "tuning" | "holdout") => {
    const c = cells.filter((x) => x.set === set);
    return {
      cells: c.length,
      inBand: c.filter((x) => x.error === 0).length,
      meanSignedError: Number((c.reduce((s, x) => s + x.error, 0) / c.length).toFixed(4)),
      largestMiss: Math.max(...c.map((x) => Math.abs(x.error))),
    };
  };
  return { format: 1, scorerVersion, lexiconVersion, holdoutSeen: HOLDOUT_SEEN, summary: { tuning: stat("tuning"), holdout: stat("holdout") }, cells };
}

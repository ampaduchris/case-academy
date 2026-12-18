import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { loadGolden, loadItem } from "./helpers";

// Hold-out suite (spec 8.7). Run once, as the exit test. Do not read the transcripts while tuning.
function cells() {
  const rows: { id: string; dim: string; score: number; band: [number, number]; err: number }[] = [];
  for (const g of loadGolden("holdout")) {
    const card = score(g, loadItem(g.itemId));
    for (const [d, band] of Object.entries(g.expected)) {
      const s = (card.scores as Record<string, number>)[d]!;
      const err = s > band[1] ? s - band[1] : s < band[0] ? s - band[0] : 0;
      rows.push({ id: g.id, dim: d, score: s, band, err });
    }
  }
  return rows;
}

describe("calibration, hold-out set", () => {
  // Scored inside each test, not while the file loads: Stryker ties a mutant to the tests that reach it.
  const result = () => {
    const rows = cells();
    const inBand = rows.filter((r) => r.err === 0).length / rows.length;
    const mean = rows.reduce((a, r) => a + r.err, 0) / rows.length;
    const worst = Math.max(...rows.map((r) => Math.abs(r.err)));
    return { rows, inBand, mean, worst };
  };
  it("[REQ-102] the hold-out set has 10 transcripts", () => {
    expect(loadGolden("holdout")).toHaveLength(10);
    const { rows, inBand, mean, worst } = result();
    console.log(`hold-out: ${rows.length} cells, ${(inBand * 100).toFixed(1)}% in band, mean signed error ${mean.toFixed(3)}, largest miss ${worst}`);
  });
  it("[REQ-102] at least 85% of cells are in band", () => {
    const { inBand } = result();
    expect(inBand).toBeGreaterThanOrEqual(0.85);
  });
  it("[REQ-102] the mean signed error is from -0.3 to +0.3", () => {
    const { mean } = result();
    expect(mean).toBeGreaterThanOrEqual(-0.3);
    expect(mean).toBeLessThanOrEqual(0.3);
  });
  it("[REQ-102] no cell is more than 1 point outside its band", () => {
    const { worst } = result();
    expect(worst).toBeLessThanOrEqual(1);
  });
});

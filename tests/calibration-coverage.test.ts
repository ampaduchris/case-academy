import { describe, expect, it } from "vitest";
import { scoreWithTrace } from "../src/scorer";
import { CAP_TABLE, RULE_TABLE } from "../src/scorer/rules";
import { loadGolden, loadItem } from "./helpers";

describe("calibration coverage", () => {
  // Scored inside each test, not while the file loads: Stryker ties a mutant to the tests that reach it.
  const coverage = () => {
    const fired = new Set<string>();
    const met = new Set<string>();
    for (const g of [...loadGolden("tuning"), ...loadGolden("holdout")]) {
      const { scorecard, trace } = scoreWithTrace(g, loadItem(g.itemId));
      for (const r of Object.values(scorecard.rules)) fired.add(r.rule);
      for (const c of trace.capsMet) met.add(c);
    }
    return { fired, met };
  };
  const rows = Object.values(RULE_TABLE).flatMap((rs) => rs.map((r) => r.id));
  it("[REQ-103] the exported table has 45 rows: five for each of nine dimensions", () => {
    expect(rows).toHaveLength(45);
  });
  it("[REQ-103] every rule row of section 8.4 is fired at least once across the 30 transcripts", () => {
    const { fired } = coverage();
    const missing = rows.filter((r) => !fired.has(r));
    expect(missing).toEqual([]);
  });
  it("[REQ-103] the condition of every cap of section 8.5 is met at least once", () => {
    const { met } = coverage();
    const caps = CAP_TABLE.map((c) => c.id);
    expect(caps).toEqual(["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]);
    expect(caps.filter((c) => !met.has(c))).toEqual([]);
  });
});

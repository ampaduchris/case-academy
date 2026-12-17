import { describe, expect, it } from "vitest";
import { DIMS, loadGolden } from "./helpers";

const all = [...loadGolden("tuning"), ...loadGolden("holdout")];
const ESTIMATION_ACTIVE = ["ask", "build", "compute", "check", "conclude", "presence"];
const BUSINESS_ACTIVE = ["ask", "build", "drive", "compute", "check", "insight", "conclude", "presence"];

describe("golden transcripts", () => {
  it("[REQ-100] there are 30 transcripts: 20 tuning and 10 hold-out", () => {
    expect(all).toHaveLength(30);
    expect(loadGolden("tuning")).toHaveLength(20);
    expect(loadGolden("holdout")).toHaveLength(10);
  });
  it("[REQ-100] the set covers three levels, both kinds and both formats", () => {
    expect(new Set(all.map((g) => g.level))).toEqual(new Set(["strong", "borderline", "weak"]));
    expect(new Set(all.map((g) => g.kind))).toEqual(new Set(["estimation", "business"]));
    expect(new Set(all.map((g) => g.format))).toEqual(new Set(["candidate-led", "interviewer-led"]));
  });
  for (const g of all) {
    it(`[REQ-100] ${g.id}: every band holds one score or two adjacent scores`, () => {
      for (const [d, band] of Object.entries(g.expected)) {
        expect(band, `${g.id} ${d}`).toHaveLength(2);
        const [lo, hi] = band;
        expect(Number.isInteger(lo) && Number.isInteger(hi), `${g.id} ${d}`).toBe(true);
        expect(lo >= 1 && hi <= 5, `${g.id} ${d}`).toBe(true);
        expect([0, 1], `${g.id} ${d}`).toContain(hi - lo);
      }
    });
    it(`[REQ-100] ${g.id}: a band and a written reason for each active dimension and none for an inactive one`, () => {
      const base = g.kind === "estimation" ? ESTIMATION_ACTIVE : BUSINESS_ACTIVE;
      const active = g.kind === "business" && g.flags.brainstorm ? [...base, "create"] : base;
      expect(Object.keys(g.expected).sort(), g.id).toEqual([...active].sort());
      expect(Object.keys(g.why).sort(), g.id).toEqual([...active].sort());
      for (const d of active) expect(g.why[d]!.trim().length, `${g.id} ${d}`).toBeGreaterThan(10);
      for (const d of DIMS.filter((x) => !active.includes(x))) {
        expect(g.expected[d], `${g.id} ${d}`).toBeUndefined();
        expect(g.why[d], `${g.id} ${d}`).toBeUndefined();
      }
    });
  }
});

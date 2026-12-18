import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { C, att, loadGolden, loadItem } from "./helpers";

describe("scorecard", () => {
  // Scored inside each test, not while the file loads: Stryker ties a mutant to the tests that reach it.
  const cards = () => loadGolden("tuning").map((g) => [g.id, score(g, loadItem(g.itemId))] as const);
  it("[REQ-090] the scorecard has the shape of section 8.6", () => {
    for (const [id, c] of cards()) {
      expect(Object.keys(c).sort(), id).toEqual(["attemptId", "events", "fixes", "lexiconVersion", "notes", "rules", "schema", "scorerVersion", "scores", "skipped"]);
      expect(c.schema).toBe(1);
      expect(c.attemptId).toBe(id);
      expect(c.scorerVersion).toMatch(/^\d+\.\d+\.\d+$/);
      expect(c.lexiconVersion).toMatch(/^\d+\.\d+\.\d+$/);
      expect(Object.keys(c.scores).sort()).toEqual(["ask", "build", "check", "compute", "conclude", "create", "drive", "insight", "presence"]);
      expect(c.fixes).toHaveLength(3);
    }
  });
  it("[REQ-090] every active dimension has one rule id, its caps, and evidence or the text no evidence found", () => {
    for (const [id, c] of cards()) {
      for (const [d, r] of Object.entries(c.rules)) {
        expect(r.rule, `${id} ${d}`).toMatch(/^[A-Z]{3}-[1-5]$/);
        expect(Array.isArray(r.caps)).toBe(true);
        if (r.evidence.length === 0) expect(r.note, `${id} ${d}`).toBe("no evidence found");
        for (const e of r.evidence) {
          expect(typeof e.t).toBe("number");
          expect(e.quote.length).toBeGreaterThan(0);
          expect(e.signal.length).toBeGreaterThan(0);
        }
      }
    }
  });
  it("[REQ-090] a dimension with no evidence says so and has an empty evidence list", () => {
    const { attempt, item } = att([C(10, "Okay.")]);
    const c = score(attempt, item);
    expect(c.rules.check!.evidence).toEqual([]);
    expect(c.rules.check!.note).toBe("no evidence found");
  });
  it("[REQ-091] a quote is cut to 160 characters and stays a substring of its turn", () => {
    const long = `Here is the equation: number of cafés times cups per café. ${"I would look at three areas of the market, ".repeat(10)}`;
    const { attempt, item } = att([C(10, long)]);
    const c = score(attempt, item);
    const ev = Object.values(c.rules).flatMap((r) => r.evidence);
    expect(ev.length).toBeGreaterThan(0);
    for (const e of ev) {
      expect(e.quote.length).toBeLessThanOrEqual(160);
      expect(long.includes(e.quote)).toBe(true);
    }
  });
  it("the scorecard carries no total, average or overall grade", () => {
    for (const [, c] of cards()) {
      const text = JSON.stringify(c).toLowerCase();
      for (const k of ["total", "average", "overall", "grade"]) expect(Object.keys(c)).not.toContain(k);
      expect(text).not.toContain('"overall"');
    }
  });
  it("[REQ-090] typed attempts note that Presence uses turn length only; a case with no data says so under Insight", () => {
    const g = loadGolden("tuning").find((x) => x.id === "T08")!;
    const c = score(g, loadItem(g.itemId));
    expect(c.notes).toContain("no data was requested");
    expect(c.notes.some((n) => /typed attempt: Presence uses turn length only/.test(n))).toBe(true);
  });
});

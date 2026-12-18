// The model review eval cases (spec 12.3, REQ-165). Each case is a strong golden transcript with one
// planted weakness, written as edits on its base so that a reader can see exactly what changed.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import { activeDimensions, score } from "../src/scorer";
import type { Attempt, Dimension, Turn } from "../src/scorer/types";
import { DIMS, loadItem } from "./helpers";

const ROOT = new URL("..", import.meta.url).pathname;
const DIR = join(ROOT, "evals", "review");
const RELEASE_BAR = 8; // spec REQ-167: at least 8 of 10 cases

type Edit =
  | { op: "delete"; t: number }
  | { op: "replace"; t: number; say: string }
  | { op: "edit"; t: number; from: string; to: string }
  | { op: "move"; t: number; to: number }
  | { op: "insert"; after: number; turns: Turn[] };

interface Case {
  schema: 1;
  id: string;
  base: string;
  planted: Dimension;
  change: string;
  why: string;
  goodReview: string;
  rulesCatch: boolean;
  edits: Edit[];
  attempt: Attempt;
}

const files = readdirSync(DIR).filter((f) => /^R\d\d\.json$/.test(f)).sort();
const cases: Case[] = files.map((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as Case);
const base = (id: string): Attempt => JSON.parse(readFileSync(join(ROOT, "tests", "golden", `${id}.json`), "utf8")) as Attempt;
const card = (a: Attempt) => score(a, loadItem(a.itemId)).scores as Record<Dimension, number | null>;

/** Applies the edits to the base turns. Every edit names a base turn by its original time. */
function applyEdits(turns: Turn[], edits: Edit[]): Turn[] {
  const rows = turns.map((x) => ({ ...x, orig: x.t as number | null }));
  const find = (t: number) => {
    const hits = rows.filter((r) => r.orig === t);
    if (hits.length !== 1) throw new Error(`edit names base turn ${t}, found ${hits.length}`);
    return hits[0]!;
  };
  for (const e of edits) {
    if (e.op === "delete") rows.splice(rows.indexOf(find(e.t)), 1);
    else if (e.op === "replace") find(e.t).say = e.say;
    else if (e.op === "edit") {
      const r = find(e.t);
      if (r.say.split(e.from).length !== 2) throw new Error(`"${e.from}" is not once in turn ${e.t}`);
      r.say = r.say.replace(e.from, e.to);
    } else if (e.op === "move") find(e.t).t = e.to;
    else rows.splice(rows.indexOf(find(e.after)) + 1, 0, ...e.turns.map((x) => ({ ...x, orig: null })));
  }
  return rows.map(({ orig: _o, ...x }) => x);
}

describe("model review eval cases", () => {
  it("[REQ-165] there are ten cases, R01 to R10", () => {
    expect(files).toEqual(Array.from({ length: 10 }, (_, i) => `R${String(i + 1).padStart(2, "0")}.json`));
  });

  it("[REQ-165] every case passes the case schema and its attempt passes the scorer's schema", () => {
    const validate = new Ajv({ allErrors: true, strict: false }).compile(JSON.parse(readFileSync(join(DIR, "case.schema.json"), "utf8")));
    for (const c of cases) {
      expect(validate(c), `${c.id} ${JSON.stringify(validate.errors)}`).toBe(true);
      expect(c.attempt.id).toBe(c.id);
      expect(() => card(c.attempt), c.id).not.toThrow();
    }
  });

  it("[REQ-165] each case names exactly one planted dimension, active in its attempt, and says why", () => {
    for (const c of cases) {
      expect(activeDimensions(c.attempt), c.id).toContain(c.planted);
      expect(c.why.length, c.id).toBeGreaterThan(40);
      expect(c.goodReview.length, c.id).toBeGreaterThan(20);
    }
  });

  it("[REQ-165] the ten cases plant every one of the nine dimensions, and Conclude once in each kind", () => {
    expect(new Set(cases.map((c) => c.planted))).toEqual(new Set(DIMS));
    const conclude = cases.filter((c) => c.planted === "conclude").map((c) => c.attempt.kind);
    expect(conclude.sort()).toEqual(["business", "estimation"]);
  });

  for (const c of cases) {
    it(`[REQ-165] ${c.id} differs from ${c.base} only by its declared edits`, () => {
      const b = base(c.base);
      expect(applyEdits(b.turns, c.edits)).toEqual(c.attempt.turns);
      const { turns: _t1, id: _i1, ...rest } = c.attempt;
      const keys = Object.keys(rest) as (keyof typeof rest)[];
      for (const k of keys) expect(rest[k], `${c.id} ${String(k)}`).toEqual((b as unknown as Record<string, unknown>)[k]);
      for (const e of c.edits) if (e.op === "edit") expect(e.from, c.id).not.toBe(e.to);
      const ts = c.attempt.turns.map((x) => x.t);
      expect(ts, `${c.id} turn times rise`).toEqual([...ts].sort((x, y) => x - y));
      expect(new Set(ts).size, `${c.id} turn times are distinct`).toBe(ts.length);
    });
  }

  // The rule scorecard is part of the review request (REQ-154). These tests pin what it shows for each case.
  for (const c of cases) {
    it(`[REQ-165] ${c.id}: the rules ${c.rulesCatch ? "catch" : "miss"} the planted weakness, and no other dimension falls more than one point`, () => {
      const got = card(c.attempt);
      const was = card(base(c.base));
      const active = activeDimensions(c.attempt);
      const others = active.filter((d) => d !== c.planted);
      if (c.rulesCatch) {
        for (const d of others) expect(got[c.planted]!, `${c.id}: ${c.planted} below ${d}`).toBeLessThan(got[d]!);
      } else {
        expect(got[c.planted], `${c.id}: rules give the planted dimension the top score`).toBe(Math.max(...active.map((d) => got[d]!)));
      }
      for (const d of others) expect(was[d]! - got[d]!, `${c.id} ${d}`).toBeLessThanOrEqual(1);
    });
  }

  it("[REQ-165] at least three cases plant a weakness the rules miss", () => {
    expect(cases.filter((c) => !c.rulesCatch).length).toBeGreaterThanOrEqual(3);
  });

  // Known-bad reviewers: an eval that these pass cannot tell a review that reads the transcript from one that does not.
  it("[REQ-165] a reviewer that names the lowest rule score stays below the release bar, whatever its tie-break order", () => {
    const lows = cases.map((c) => {
      const got = card(c.attempt);
      const active = activeDimensions(c.attempt);
      const min = Math.min(...active.map((d) => got[d]!));
      return { planted: c.planted, lowest: active.filter((d) => got[d] === min) };
    });
    let best = 0;
    const permute = (rest: Dimension[], order: Dimension[]): void => {
      if (rest.length === 0) {
        const passed = lows.filter((l) => order.find((d) => l.lowest.includes(d)) === l.planted).length;
        best = Math.max(best, passed);
        return;
      }
      for (const d of rest) permute(rest.filter((x) => x !== d), [...order, d]);
    };
    permute([...DIMS] as Dimension[], []);
    expect(best).toBeLessThan(RELEASE_BAR);
  });

  it("[REQ-165] a reviewer that always names the same dimension stays below the release bar", () => {
    for (const d of DIMS) expect(cases.filter((c) => c.planted === d).length, d).toBeLessThan(RELEASE_BAR);
  });
});

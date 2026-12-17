import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { CONDITION_FIXES, STAGE_FIXES } from "../src/scorer/fixes";
import { RULE_TABLE } from "../src/scorer/rules";
import { C, att, loadGolden, loadItem } from "./helpers";

const g = (id: string) => loadGolden("tuning").find((x) => x.id === id)!;
const fixesOf = (a: Parameters<typeof score>[0], i: Parameters<typeof score>[1]) => score(a, i).fixes;

const M3 = [
  C(10, "Do we count only cafés?"),
  C(30, "I would take the number of cafés times the cups each sells a day."),
  C(60, "I assume one café per 2,000 people, because each needs a neighbourhood, so 800,000 divided by 2,000 is 400 cafés."),
  C(90, "400 times 250 is 100,000 cups."),
];
const CHECK = C(105, "That seems reasonable.");
const BARE = C(120, "My answer is about 100,000 cups.");
const REASONED = C(120, "My answer is about 100,000 cups, because 400 cafés at 250 cups each gives 100,000.");

describe("fixes", () => {
  it("[REQ-092] every condition id of the rule table has a fixed imperative sentence", () => {
    for (const rows of Object.values(RULE_TABLE)) {
      for (const row of rows) for (const c of row.conditions) expect(CONDITION_FIXES[c.id], c.id).toMatch(/^[A-Z][^.]*\.$/);
    }
    for (const s of ["Ask", "Build", "Compute", "Check", "Conclude"] as const) expect(STAGE_FIXES[s]).toMatch(/^[A-Z][^.]*\.$/);
  });
  it("[REQ-092] a number only: one fix for each of the first three skipped stages", () => {
    const t = g("T02");
    expect(fixesOf(t, loadItem(t.itemId))).toEqual([STAGE_FIXES.Ask, STAGE_FIXES.Build, STAGE_FIXES.Check]);
  });
  it("[REQ-092] four skipped stages: the first three in stage order", () => {
    const t = g("T08");
    expect(fixesOf(t, loadItem(t.itemId))).toEqual([STAGE_FIXES.Ask, STAGE_FIXES.Build, STAGE_FIXES.Compute]);
  });
  it("[REQ-092] one skipped stage, then the lowest remaining dimensions", () => {
    const { attempt, item } = att([...M3, BARE]);
    const card = score(attempt, item);
    expect(card.skipped).toEqual(["Check"]);
    expect(card.scores).toMatchObject({ ask: 3, build: 3, compute: 4, check: 1, conclude: 1, presence: 3 });
    expect(card.fixes).toEqual([STAGE_FIXES.Check, CONDITION_FIXES["CON-2/no-skipped-stage"], CONDITION_FIXES["ASK-4/topics"]]);
  });
  it("[REQ-092] no skipped stage: lowest score first, ties in rubric order", () => {
    const { attempt, item } = att([...M3, CHECK, BARE]);
    const card = score(attempt, item);
    expect(card.skipped).toEqual([]);
    expect(card.scores).toMatchObject({ ask: 3, build: 3, compute: 4, check: 3, conclude: 2, presence: 3 });
    expect(card.fixes).toEqual([CONDITION_FIXES["CON-3/reason"], CONDITION_FIXES["ASK-4/topics"], CONDITION_FIXES["BLD-4/extras"]]);
  });
  it("[REQ-092] equal scores keep rubric order and each fix names the first unmet condition of the next row up", () => {
    const { attempt, item } = att([...M3, CHECK, REASONED]);
    const card = score(attempt, item);
    expect(card.scores).toMatchObject({ ask: 3, build: 3, compute: 4, check: 3, conclude: 3, presence: 3 });
    expect(card.fixes).toEqual([
      CONDITION_FIXES["ASK-4/topics"],
      CONDITION_FIXES["BLD-4/extras"],
      CONDITION_FIXES["CHK-4/second-method-with-figure"],
    ]);
  });
});

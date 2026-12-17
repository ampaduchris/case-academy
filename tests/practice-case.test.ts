import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { score } from "../src/scorer";
import {
  buildPracticeAttempt,
  canShowKey,
  countAttempts,
  toScorerItem,
  wordCount,
  type ContentItem,
  type StageAnswers,
} from "../src/engine/practice";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8")) as ContentItem;
const bike = read("cases/c-bike-courier.json");
const bread = read("estimations/e-town-bread.json");

const full: StageAnswers = {
  Ask: "What is the objective, and which area is the depot for?",
  Build: "Here is the equation: new deliveries times contribution, minus rent. My hypothesis is that it pays if most deliveries are new.",
  Compute: "£6.50 minus £4.20 is £2.30 a delivery, because that is revenue less cost. 48 deliveries times 26 days times £2.30 is about £2,870.",
  Check: "That seems reasonable. With no shift the net would be about £2,450, so the shift matters.",
  Conclude: "Open it, because the net is about £1,070 a month and payback is 8.4 months. The risk is the shift.",
};

describe("practice case", () => {
  it("[REQ-011] the key control needs an answer of at least one word", () => {
    expect(wordCount("")).toBe(0);
    expect(wordCount("   \n ")).toBe(0);
    expect(wordCount("one")).toBe(1);
    expect(canShowKey("")).toBe(false);
    expect(canShowKey("  ")).toBe(false);
    expect(canShowKey("Why")).toBe(true);
  });
  it("[REQ-013] builds an attempt with one candidate turn per answered stage, in stage order", () => {
    const a = buildPracticeAttempt({ id: "a1", item: bike, answers: full });
    expect(a.mode).toBe("practice");
    expect(a.kind).toBe("business");
    expect(a.itemId).toBe("c-bike-courier");
    expect(a.turns.map((t) => t.stage)).toEqual(["Ask", "Build", "Compute", "Check", "Conclude"]);
    expect(a.turns.every((t) => t.who === "candidate")).toBe(true);
    const ts = a.turns.map((t) => t.t);
    expect([...ts].sort((x, y) => x - y)).toEqual(ts);
    expect(new Set(ts).size).toBe(ts.length);
  });
  it("[REQ-012] an empty stage has no turn and is recorded as skipped and scored 1", () => {
    const a = buildPracticeAttempt({ id: "a2", item: bike, answers: { ...full, Check: "  " } });
    expect(a.turns.map((t) => t.stage)).toEqual(["Ask", "Build", "Compute", "Conclude"]);
    const card = score(a, toScorerItem(bike));
    expect(card.skipped).toEqual(["Check"]);
    expect(card.scores.check).toBe(1);
  });
  it("[REQ-012] strong Check wording in another stage does not rescue an empty Check", () => {
    const a = buildPracticeAttempt({
      id: "a3",
      item: bike,
      answers: { ...full, Check: "", Conclude: full.Conclude + " As a sanity check, with no shift the net would be £2,450, so that seems reasonable." },
    });
    expect(score(a, toScorerItem(bike)).scores.check).toBe(1);
  });
  it("[REQ-013] a business case scorecard has eight scores, an estimation six, each with a rule id", () => {
    const biz = score(buildPracticeAttempt({ id: "a4", item: bike, answers: full }), toScorerItem(bike));
    const live = Object.entries(biz.scores).filter(([, v]) => v !== null).map(([k]) => k);
    expect(live.sort()).toEqual(["ask", "build", "check", "compute", "conclude", "drive", "insight", "presence"]);
    for (const k of live) expect(biz.rules[k as keyof typeof biz.rules]?.rule).toMatch(/\w/);
    const est = buildPracticeAttempt({ id: "a5", item: bread, answers: full, finalFigure: "150000" });
    expect(est.kind).toBe("estimation");
    const card = score(est, toScorerItem(bread));
    expect(Object.values(card.scores).filter((v) => v !== null)).toHaveLength(6);
  });
  it("[REQ-016] giving up is recorded on the attempt", () => {
    const a = buildPracticeAttempt({ id: "a6", item: bread, answers: {}, gaveUp: true });
    expect(a.flags.gaveUp).toBe(true);
    expect(buildPracticeAttempt({ id: "a7", item: bread, answers: full, finalFigure: "1" }).flags.gaveUp).toBe(false);
  });
  it("[REQ-013] the builder does not mutate its inputs and is deterministic", () => {
    const answers = { ...full };
    const copy = JSON.stringify(answers);
    const x = buildPracticeAttempt({ id: "a8", item: bike, answers });
    const y = buildPracticeAttempt({ id: "a8", item: bike, answers });
    expect(x).toEqual(y);
    expect(JSON.stringify(answers)).toBe(copy);
  });
  it("[REQ-010] counts attempts by item id", () => {
    expect(countAttempts([{ itemId: "x" }, { itemId: "y" }, { itemId: "x" }])).toEqual({ x: 2, y: 1 });
  });
});

import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { countIdeas } from "../src/scorer/create";
import { C, I, att, loadItem, ruleFor, type Case } from "./helpers";

const A = loadItem("B-A");
const brain = (list: string) => [I(10, A.brainstorm!), C(20, list)];
const opts = { kind: "business" as const, item: "B-A", flags: { brainstorm: true, gaveUp: false } };

const L = {
  one: "Bake less and discount late.",
  two: "Bake less; discount late.",
  three: "Bake less; discount late; donate the rest.",
  four: "Bake less; discount late; donate the rest; bake to order.",
  five: "Two groups: forecasting and end of day. Forecasting: order by shop; adjust for weather. End of day: discount late; donate the rest; sell by app.",
  six: "Two groups: forecasting and end of day. Forecasting: order by shop; adjust for weather; cut slow lines. End of day: discount late; donate the rest; sell by app.",
  reasoned4:
    "Cost side: cut waste because bread is thrown away; renegotiate rent because rates rose. Revenue side: raise prices because demand is firm; add a loyalty card so that visits rise.",
  seven6:
    "Two groups: forecasting and end of day. Forecasting: order by shop, because local demand differs; adjust for weather, because rain cuts footfall; cut slow lines, because they are thrown away most. End of day: discount in the last hour, which would recover margin; donate the rest, which would cut fees; sell by app, because it reaches new buyers.",
  seven7:
    "Two groups: forecasting and end of day. Forecasting: order by shop, because local demand differs; adjust for weather, because rain cuts footfall; cut slow lines, because they are thrown away most. End of day: discount in the last hour, which would recover margin; donate the rest, which would cut fees; sell by app, because it reaches new buyers; bake to order, so that supply follows demand.",
};

const cases: Case[] = [
  ["boundary: I of 2", brain(L.two), opts, "CRE-1"],
  ["boundary: I of 3", brain(L.three), opts, "CRE-2"],
  ["a single idea", brain(L.one), opts, "CRE-1"],
  ["boundary: I of 4", brain(L.four), opts, "CRE-3"],
  ["boundary: I of 5 with two groups", brain(L.five), opts, "CRE-3"],
  ["boundary: I of 6 with two groups", brain(L.six), opts, "CRE-4"],
  ["I of 4, two groups and a reason for nearly every idea", brain(L.reasoned4), opts, "CRE-4"],
  ["boundary: I of 6 with a reason for each", brain(L.seven6), opts, "CRE-4"],
  ["boundary: I of 7, groups first, reasons for each", brain(L.seven7), opts, "CRE-5"],
];

describe("Create rules", () => {
  for (const [name, turns, o, want] of cases) {
    it(`[REQ-071] ${name} gives ${want}`, () => {
      expect(ruleFor("create", turns, o)).toBe(want);
    });
  }
  it("[REQ-071] Create is null when the brainstorm flag is false", () => {
    const { attempt, item } = att(brain(L.seven7), { ...opts, flags: { brainstorm: false, gaveUp: false } });
    const card = score(attempt, item);
    expect(card.scores.create).toBeNull();
    expect(card.rules.create).toBeUndefined();
  });
  const idea: [string, string, { I: number; G: number; R: number }][] = [
    ["commas and a final and, four short clauses", "Bake less, discount at the end of the day, cut some products, and forecast demand better.", { I: 4, G: 0, R: 0 }],
    ["two clauses joined by and stay one idea", "Open in the evenings and hire more dentists.", { I: 1, G: 0, R: 0 }],
    ["ordinal markers", "First, order by shop, because local demand differs. Second, cut slow lines. Third, discount late.", { I: 3, G: 0, R: 1 }],
    ["numbered lines", "1. forecast demand\n2. discount late\n3. donate the rest\n4. bake to order", { I: 4, G: 0, R: 0 }],
    ["lettered markers and semicolons", "a) forecast; b) discount; c) donate; d) cut lines; e) bake to order", { I: 5, G: 0, R: 0 }],
    ["two labelled groups with reasons", "Cost side: cut waste; renegotiate rent. Revenue side: raise prices because demand is firm; add a loyalty card so that visits rise.", { I: 4, G: 2, R: 2 }],
    ["groups declared first", "Two groups: longer hours and more output. Longer hours: open evenings; start earlier. More output: add a chair, so that dentists do fewer cleans; shorten check-ups.", { I: 4, G: 2, R: 1 }],
    ["a clause that only names a group is a group", "On the cost side. Cut waste. On the revenue side. Raise prices.", { I: 2, G: 2, R: 0 }],
    ["semicolons with one reason", "Discount late in the day because unsold bread is thrown away; donate the rest; stop baking slow lines; bake some lines to order; sell surplus through an app.", { I: 5, G: 0, R: 1 }],
    ["questions and exclamations end an idea", "Bake less! Discount late? Donate the rest.", { I: 3, G: 0, R: 0 }],
    ["two-digit and bracketed markers, with blank lines", "9) forecast demand\n\n10. discount late\n 11. donate the rest", { I: 3, G: 0, R: 0 }],
    ["the larger of the groups announced and the groups labelled", "Three groups: costs, sales and waste. Costs: bake less. Sales: raise prices.", { I: 2, G: 3, R: 0 }],
    ["a list with a clause of more than 12 words stays one idea", "Bake less, discount late, and ask each of the shops to send its own forecast to the bakery by noon.", { I: 1, G: 0, R: 0 }],
    ["three short clauses", "Bake less, discount late, and donate.", { I: 3, G: 0, R: 0 }],
  ];
  const order: [string, string, boolean][] = [
    ["no group", "Discount late; donate the rest.", false],
    ["a label before its ideas", "Cost side: cut waste; renegotiate rent.", true],
    ["a label alone on its line", "Costs:\ncut waste; renegotiate rent", true],
    ["a label after the first idea", "Donate the rest. Cost side: cut waste; renegotiate rent.", false],
    ["a spoken group before its ideas", "On the cost side. Cut waste.", true],
    ["a spoken group after the first idea", "Donate the rest. On the cost side. Cut waste.", false],
    ["groups announced after the first idea", "Donate the rest. Two groups: costs and revenue. Costs: cut waste.", true],
  ];
  for (const [name, text, want] of order) {
    it(`[REQ-071] groups named first: ${name} gives ${want}`, () => {
      expect(countIdeas(text).groupsFirst).toBe(want);
    });
  }
  it("[REQ-071] a label is at most four words with no digit; anything longer is an idea", () => {
    expect(countIdeas("Things we do on site: cut waste; bake less.")).toMatchObject({ I: 2, G: 0 });
    expect(countIdeas("Things done on site: cut waste; bake less.")).toMatchObject({ I: 2, G: 1 });
    expect(countIdeas("Option 1: cut waste; bake less.")).toMatchObject({ I: 2, G: 0 });
  });
  for (const [name, text, want] of idea) {
    it(`[REQ-071] idea counting: ${name}`, () => {
      expect(countIdeas(text)).toMatchObject(want);
    });
  }
});

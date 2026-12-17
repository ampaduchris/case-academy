import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { C, I, att, loadItem, ruleFor, type Case } from "./helpers";

const A = loadItem("B-A");
const [D1, D2, D3] = [A.data[0]!.text, A.data[1]!.text, A.data[2]!.text];
const biz = { kind: "business" as const, item: "B-A" };
const REQ = "Could I have the cost lines?";

const cases: Case[] = [
  ["data given, no implication", [C(10, REQ), I(20, D2), C(30, "Ingredients rose £1.2 million.")], biz, "INS-1"],
  [
    "an implication on no data turn",
    [C(10, REQ), I(20, D2), C(30, "Ingredients rose £1.2 million."), C(40, "Could I have units sold?"), C(50, "That means the problem is cost.")],
    biz,
    "INS-2",
  ],
  ["an implication on a data turn", [C(10, REQ), I(20, D2), C(30, "Ingredients rose £1.2 million, which means costs drive the fall.")], biz, "INS-3"],
  [
    "an implication combining two data items",
    [C(10, "Could I have units sold?"), I(20, D1), C(30, "Could I have waste?"), I(40, D3), C(50, "Volume rose 4% but waste rose to 14%, which means waste is the driver.")],
    biz,
    "INS-4",
  ],
  [
    "boundary: figures from one data item only",
    [C(10, "Could I have units sold?"), I(20, D1), C(30, "Could I have waste?"), I(40, D3), C(50, "Waste went from 9% to 14%, which means waste rose.")],
    biz,
    "INS-3",
  ],
  [
    "an implication with the next step and a benchmark",
    [
      C(10, "Could I have units sold?"),
      I(20, D1),
      C(30, "Could I have waste?"),
      I(40, D3),
      C(50, "Volume rose 4% but waste rose to 14%, which means waste is the driver. Compared with the industry, 14% is high. Next, what share of production is unsold?"),
    ],
    biz,
    "INS-5",
  ],
  [
    "boundary: the same without the benchmark",
    [
      C(10, "Could I have units sold?"),
      I(20, D1),
      C(30, "Could I have waste?"),
      I(40, D3),
      C(50, "Volume rose 4% but waste rose to 14%, which means waste is the driver. Next, what share of production is unsold?"),
    ],
    biz,
    "INS-4",
  ],
];

describe("Insight rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-070] ${name} gives ${want}`, () => {
      expect(ruleFor("insight", turns, opts)).toBe(want);
    });
  }
  it("[REQ-070] with no data and no exhibit Insight is 1 and the scorecard says so", () => {
    const { attempt, item } = att([C(10, "That means nothing yet.")], biz);
    const card = score(attempt, item);
    expect(card.rules.insight!.rule).toBe("INS-1");
    expect(card.notes).toContain("no data was requested");
  });
});

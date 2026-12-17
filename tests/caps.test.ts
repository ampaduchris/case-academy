import { describe, expect, it } from "vitest";
import { score, scoreWithTrace } from "../src/scorer";
import { C, I, att, loadItem } from "./helpers";

const STRUCT = "Here is the equation: number of cafés times cups per café.";
const HYP = "My hypothesis is that chains sell more cups.";
const START = "I would start with the number of cafés.";
const CHECKIN = "Does that approach work?";

describe("cap C1 skipped stage", () => {
  it("[REQ-080] Check wording placed only in a practice turn for another stage leaves Check at 1", () => {
    const { attempt, item } = att(
      [
        C(10, "Do we count only cafés?", { stage: "Ask" }),
        C(20, STRUCT, { stage: "Build" }),
        C(
          30,
          "800,000 divided by 2,000 is 400 cafés, because a neighbourhood supports one or two. As a second method, 15% of 800,000 people buy one coffee, which is 120,000. The two results are within about 7% of each other. The most sensitive input is the share of people who buy.",
          { stage: "Compute" },
        ),
        C(50, "My answer is about 100,000 cups, because 400 cafés at 250 cups each gives 100,000.", { stage: "Conclude" }),
      ],
      { mode: "practice", style: null },
    );
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(scorecard.skipped).toContain("Check");
    expect(trace.preCap.check).toBeGreaterThan(1);
    expect(scorecard.scores.check).toBe(1);
    expect(scorecard.rules.check!.caps).toContain("C1");
  });
});

describe("cap C2 unreasoned estimate", () => {
  const turns = [
    C(10, "400 times 0.3 is 120 chain outlets."),
    C(30, "120 times 600 is 72,000 cups."),
    C(50, "280 times 200 is 56,000 cups."),
    C(70, "72,000 plus 56,000 is 128,000 cups."),
  ];
  it("[REQ-081] an estimation without a figure with a reason scores Compute at most 2", () => {
    const { attempt, item } = att(turns);
    const card = score(attempt, item);
    expect(card.scores.compute).toBeLessThanOrEqual(2);
    expect(card.rules.compute!.caps).toContain("C2");
  });
  it("[REQ-081] the same turns in a business case are uncapped", () => {
    const { attempt, item } = att(turns, { kind: "business", item: "B-A" });
    const card = score(attempt, item);
    expect(card.scores.compute).toBe(4);
    expect(card.rules.compute!.caps).not.toContain("C2");
  });
});

describe("cap C3 conclusion without a figure", () => {
  const base = [
    C(10, "Could I have the cost lines?"),
    I(15, "Staff and running costs are £2,200 per clinic per Saturday."),
    C(30, "40 times £90 is £3,600 per clinic per Saturday."),
  ];
  const mk = (tail: ReturnType<typeof C>[]) => att([...base, ...tail], { kind: "business", item: "B-B" });
  it("[REQ-082] a conclusion with no figure is capped at 3", () => {
    const { attempt, item } = mk([
      C(60, "My recommendation is to open on Saturdays. Reasons: the economics work, and the payback is short. The main risk is staffing. Next step: pilot in a few clinics."),
    ]);
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).toContain("C3");
    expect(scorecard.scores.conclude).toBeLessThanOrEqual(3);
  });
  it("[REQ-082] a figure only in the answer to an extension question does not lift the cap", () => {
    const { attempt, item } = mk([
      C(60, "My recommendation is to open on Saturdays. Reasons: the economics work, and the payback is short. The main risk is staffing."),
      I(80, "What would you do if staff refused Saturdays?"),
      C(95, "I would pay a premium of £50 an hour, so costs rise 5%."),
    ]);
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).toContain("C3");
    expect(scorecard.scores.conclude).toBeLessThanOrEqual(3);
  });
  it("[REQ-082] a figure in the concluding segment lifts the cap", () => {
    const { attempt, item } = mk([
      C(60, "My recommendation is to open on Saturdays. Reasons: each clinic earns £500 per Saturday, and the set-up pays back in 3 months. The main risk is staffing."),
    ]);
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).not.toContain("C3");
    expect(scorecard.scores.conclude).toBeGreaterThanOrEqual(4);
  });
});

describe("cap C4 hints", () => {
  const turns = [C(10, `${STRUCT} ${HYP} ${START} ${CHECKIN}`)];
  for (const [hints, ceiling] of [[0, 5], [1, 4], [2, 3], [5, 1]] as const) {
    it(`[REQ-083] ${hints} hints on Build give a ceiling of ${ceiling}`, () => {
      const { attempt, item } = att(turns, { hints: hints ? { Build: hints } : {} });
      const card = score(attempt, item);
      expect(card.scores.build).toBe(ceiling);
      if (hints) expect(card.rules.build!.caps).toContain("C4");
    });
  }
});

describe("caps C5 to C8", () => {
  const driveTurns = (recAt: number | null) => [
    C(10, "Could I have the cost lines?"),
    I(20, loadItem("B-A").data[1]!.text),
    C(40, "Could I have the change in units sold?"),
    I(50, loadItem("B-A").data[0]!.text),
    C(70, "So far: costs explain the fall."),
    ...(recAt === null ? [] : [C(recAt, "My recommendation is to cut waste.")]),
  ];
  it("[REQ-084] C5: overrun with the recommendation after the clock caps Drive at 3", () => {
    const { attempt, item } = att(driveTurns(1501), { kind: "business", item: "B-A", overrunS: 30 });
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.preCap.drive).toBe(4);
    expect(trace.capsMet).toContain("C5");
    expect(scorecard.scores.drive).toBe(3);
  });
  it("[REQ-084] C5 just missed: overrun but the recommendation starts at the clock", () => {
    const { attempt, item } = att(driveTurns(1500), { kind: "business", item: "B-A", overrunS: 30 });
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).not.toContain("C5");
    expect(scorecard.scores.drive).toBe(4);
  });
  it("[REQ-084] C5: no recommendation at all, with overrun, also caps Drive", () => {
    const { attempt, item } = att(driveTurns(null), { kind: "business", item: "B-A", overrunS: 30 });
    expect(score(attempt, item).scores.drive).toBe(3);
  });
  it("[REQ-084] C5 in an estimation caps Presence at 3 instead", () => {
    const turns = [
      C(10, "Do we count only cafés? Does that approach work?"),
      C(40, "Does that approach work? 800,000 divided by 2,000 is 400 cafés."),
      C(50, "My answer is about 100,000 cups."),
    ];
    const over = att(turns, { overrunS: 30, clockS: 40 });
    const { scorecard, trace } = scoreWithTrace(over.attempt, over.item);
    expect(trace.preCap.presence).toBeGreaterThanOrEqual(4);
    expect(scorecard.scores.presence).toBe(3);
    const fine = att(turns, { overrunS: 0 });
    expect(score(fine.attempt, fine.item).scores.presence).toBeGreaterThanOrEqual(4);
  });
  it("[REQ-084] C6: two uncorrected errors cap Compute at 2; one does not", () => {
    const one = att(
      [C(10, "40 times 90 is 3,200."), C(30, "3,600 minus 2,200 is 1,400.")],
      { kind: "business", item: "B-B" },
    );
    const two = att(
      [C(10, "40 times 90 is 3,200."), C(30, "23 million times 0.5 is 10 million.")],
      { kind: "business", item: "B-B" },
    );
    const c1 = scoreWithTrace(one.attempt, one.item);
    const c2 = scoreWithTrace(two.attempt, two.item);
    expect(c1.trace.capsMet).not.toContain("C6");
    expect(c1.scorecard.scores.compute).toBe(3);
    expect(c2.trace.capsMet).toContain("C6");
    expect(c2.scorecard.scores.compute).toBeLessThanOrEqual(2);
  });
  it("[REQ-084] C7: gave up caps Conclude at 2; the same attempt without it does not", () => {
    const turns = [
      C(10, "Do we count only cafés?"),
      C(20, STRUCT),
      C(40, "800,000 divided by 2,000 is 400 cafés, because a neighbourhood supports one or two."),
      C(60, "That seems reasonable."),
      C(80, "My answer is about 100,000 cups, because 400 cafés at 250 cups each gives 100,000."),
    ];
    const gave = att(turns, { flags: { brainstorm: false, gaveUp: true } });
    const kept = att(turns);
    expect(score(gave.attempt, gave.item).scores.conclude).toBe(2);
    expect(score(kept.attempt, kept.item).scores.conclude).toBe(3);
  });
  const c8 = (figure: string) =>
    att([
      C(10, "Do we count only cafés?"),
      C(20, STRUCT),
      C(40, "I assume one café per 2,000 people, because a neighbourhood supports one or two, so 800,000 divided by 2,000 is 400 cafés."),
      C(60, "400 times 0.3 is 120 chain outlets, and 120 times 600 is 72,000 cups, rounded down slightly."),
      C(80, "As a check, another way: 15% of 800,000 people buy one coffee, which is 120,000 cups."),
      C(100, `My answer is about ${figure} cups. Two reasons: 120 chain outlets at 600 cups is 72,000, and the demand check gives 120,000. The main risk is the chain share. Next step: count outlets to confirm the ${figure}.`),
    ]);
  it("[REQ-084] C8: at factor 1.5 and reference 125,000 a final figure of 27,700 is capped", () => {
    const { attempt, item } = c8("27,700");
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).toContain("C8");
    expect(scorecard.scores.compute).toBeLessThanOrEqual(3);
    expect(scorecard.scores.conclude).toBeLessThanOrEqual(3);
  });
  it("[REQ-084] C8 reads the estimate, not a trailing percentage: 120,000 then 80% is not capped", () => {
    const { attempt, item } = c8("120,000");
    const last = attempt.turns[attempt.turns.length - 1]!;
    last.say += " I am 80% confident in that.";
    const { trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).not.toContain("C8");
  });
  it("[REQ-084] C8 still caps a far-off estimate followed by a percentage: 27,700 then 80%", () => {
    const { attempt, item } = c8("27,700");
    const last = attempt.turns[attempt.turns.length - 1]!;
    last.say += " I am 80% confident in that.";
    const { trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).toContain("C8");
  });
  it("[REQ-084] C8 just missed: 27,800 is not capped", () => {
    const { attempt, item } = c8("27,800");
    const { scorecard, trace } = scoreWithTrace(attempt, item);
    expect(trace.capsMet).not.toContain("C8");
    expect(scorecard.scores.compute).toBeGreaterThanOrEqual(4);
    expect(scorecard.scores.conclude).toBeGreaterThanOrEqual(4);
  });
});

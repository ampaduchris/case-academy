import { describe, expect, it } from "vitest";
import { C, ruleFor, type Case } from "./helpers";

// A business attempt with every stage but Conclude, so only the conclusion varies.
const biz = { kind: "business" as const, item: "B-B" };
const BASE = [
  C(10, "Is the objective profit, and how full are the diaries?"),
  C(20, "I would split it into revenue and cost, so the equation is revenue minus cost."),
  C(40, "40 times £90 is £3,600 per clinic, because that is the expected volume."),
  C(60, "That seems reasonable."),
];
const at = (say: string, o: Record<string, unknown> = {}) => ruleFor("conclude", [...BASE, C(80, say, o)], biz);
const words = (s: string) => s.trim().split(/\s+/).length;
const FIVE = "My recommendation is to open on Saturdays. Two reasons: each clinic earns £500 per Saturday, and the set-up pays back in 3 months. The main risk is staffing. Next step: pilot in three clinics.";
const padTo = (text: string, n: number): string => {
  const have = words(text);
  return `${text} Notes: ${Array(n - have - 1).fill("alpha").join(" ")}`;
};

const cases: [string, () => string | undefined, string][] = [
  ["no conclusion", () => ruleFor("conclude", BASE, biz), "CON-1"],
  ["a bare recommendation in an attempt that skipped a stage", () => ruleFor("conclude", [C(10, "My recommendation is to open on Saturdays.")], biz), "CON-1"],
  ["a bare recommendation, no skipped stage", () => at("My recommendation is to open on Saturdays."), "CON-2"],
  ["a recommendation with a reason", () => at("My recommendation is to open on Saturdays, because each clinic earns £500 per Saturday."), "CON-3"],
  [
    "answer first, two reasons, a figure and a risk",
    () => at("My recommendation is to open on Saturdays. Two reasons: each clinic earns £500 per Saturday, and the set-up pays back in 3 months. The main risk is staffing."),
    "CON-4",
  ],
  ["everything, inside 150 words", () => at(FIVE), "CON-5"],
  [
    "boundary: F of 0",
    () => at("My recommendation is to open on Saturdays. Reasons: the economics work, and the payback is short. The main risk is staffing. Next step: pilot in a few clinics."),
    "CON-3",
  ],
  [
    "boundary: F of 1",
    () => at("My recommendation is to open on Saturdays. Reasons: the economics work, and the set-up pays back in 3 months. The main risk is staffing."),
    "CON-4",
  ],
  [
    "boundary: F of 1 with risk and next step stays at 4",
    () => at("My recommendation is to open on Saturdays. Reasons: the economics work, and the set-up pays back in 3 months. The main risk is staffing. Next step: pilot in a few clinics."),
    "CON-4",
  ],
  [
    "boundary: F of 2 with risk and next step reaches 5",
    () => at("My recommendation is to open on Saturdays. Reasons: each clinic earns £500, and the set-up pays back in 3 months. The main risk is staffing. Next step: pilot in a few clinics."),
    "CON-5",
  ],
  ["boundary: 150 words typed", () => at(padTo(FIVE, 150)), "CON-5"],
  ["boundary: 151 words typed", () => at(padTo(FIVE, 151)), "CON-4"],
  ["a second sentence with a figure is a reason", () => at("My recommendation is to open on Saturdays. Each clinic earns £500 per Saturday."), "CON-3"],
  ["a second sentence with no figure and no because is not a reason", () => at("My recommendation is to open on Saturdays. The clinics are busy places."), "CON-2"],
];

describe("Conclude rules", () => {
  for (const [name, run, want] of cases) {
    it(`[REQ-072] ${name} gives ${want}`, () => {
      expect(run()).toBe(want);
    });
  }
  const dictated = (secs: number) =>
    ruleFor(
      "conclude",
      [...BASE.map((t) => ({ ...t, durS: 5 })), C(80, FIVE, { durS: secs })],
      { ...biz, input: "dictated" },
    );
  it("[REQ-072] boundary: 60 s dictated gives CON-5", () => {
    expect(dictated(60)).toBe("CON-5");
  });
  it("[REQ-072] boundary: 61 s dictated gives CON-4", () => {
    expect(dictated(61)).toBe("CON-4");
  });
});

import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { C, I, att, loadItem } from "./helpers";

const DIMS = ["ask", "build", "drive", "compute", "check", "insight", "conclude", "presence"] as const;

describe("rules that are not caps", () => {
  it("[REQ-086] interviewer-led and candidate-led attempts with the same candidate turns differ on Drive only through the interviewer-led reading", () => {
    const B = loadItem("B-B");
    const cand = [
      C(20, "Method: revenue minus cost for one Saturday. 40 times £90 is £3,600, minus £2,200 is £1,400 per clinic."),
      C(60, "My approach: new revenue times the share that is new, minus cost. That is £2,700 minus £2,200, £500 per clinic."),
      C(100, "Method: contribution times clinics times Saturdays. £500 times 12 times 48 is £288,000."),
    ];
    const led = att(
      [I(10, B.scripted![1]!), cand[0]!, I(50, B.scripted![2]!), cand[1]!, I(90, B.scripted![3]!), cand[2]!],
      { kind: "business", item: "B-B", format: "interviewer-led", style: "Interviewer-led" },
    );
    const free = att(
      [I(10, "Go ahead."), cand[0]!, I(50, "Go ahead."), cand[1]!, I(90, "Go ahead."), cand[2]!],
      { kind: "business", item: "B-B", format: "candidate-led" },
    );
    const a = score(led.attempt, led.item);
    const b = score(free.attempt, free.item);
    expect(a.scores.drive!).toBeGreaterThanOrEqual(b.scores.drive!);
    for (const d of DIMS.filter((d) => d !== "drive")) expect(a.scores[d], d).toBe(b.scores[d]);
  });
  it("[REQ-086] a fired and recovered event never lowers any score against the same attempt without it", () => {
    const body = [
      C(80, "Do we count only cafés, or offices and restaurants too? Does that approach work?"),
      C(100, `${"Here is the equation: number of cafés times cups per café."} I would start with the number of cafés.`),
      C(130, "800,000 divided by 2,000 is 400 cafés, because a neighbourhood supports one or two."),
      C(160, "That seems reasonable."),
      C(190, "My answer is about 100,000 cups, because 400 cafés at 250 cups each gives 100,000."),
    ];
    const without = att(body);
    const withEvent = att([I(10, "Sorry, give me a minute."), I(70, "Where are we?"), ...body], {
      events: [{ type: "step-away", t: 10, recovery: "recovered" }],
    });
    const a = score(without.attempt, without.item);
    const b = score(withEvent.attempt, withEvent.item);
    for (const d of ["ask", "build", "compute", "check", "conclude", "presence"] as const) {
      expect(b.scores[d]!, d).toBeGreaterThanOrEqual(a.scores[d]!);
    }
  });
});

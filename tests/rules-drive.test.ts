import { describe, expect, it } from "vitest";
import { C, I, loadItem, ruleFor, type Case } from "./helpers";

const A = loadItem("B-A");
const B = loadItem("B-B");
const D1 = A.data[0]!.text;
const D2 = A.data[1]!.text;
const REQ1 = "Could I have the cost lines?";
const REQ2 = "Could I have the change in units sold?";
const VAGUE = "Do you have any data?";
const SYN = "So far: costs explain the fall.";
const REC = "My recommendation is to cut waste.";
const ASKED = I(5, "How would you like to proceed?");
const biz = { kind: "business" as const, item: "B-A" };

const cases: Case[] = [
  ["no request and no next step", [C(10, "Costs are the main issue.")], biz, "DRV-1"],
  ["one vague request", [C(10, VAGUE)], biz, "DRV-2"],
  ["one precise request", [C(10, REQ1)], biz, "DRV-3"],
  ["two precise requests and a synthesis", [C(10, REQ1), I(20, D2), C(30, REQ2), I(40, D1), C(50, SYN)], biz, "DRV-4"],
  ["the same with an unprompted close", [C(10, REQ1), I(20, D2), C(30, REQ2), I(40, D1), C(50, SYN), C(70, REC)], biz, "DRV-5"],
  ["boundary: P equal to V", [ASKED, C(10, REQ1), C(30, VAGUE)], biz, "DRV-3"],
  ["boundary: P one below V", [ASKED, C(10, REQ1), C(30, VAGUE), C(50, VAGUE)], biz, "DRV-2"],
  ["boundary: P twice V", [C(10, REQ1), I(20, D2), C(30, REQ2), C(50, VAGUE), C(70, SYN)], biz, "DRV-4"],
  ["boundary: P one below twice V", [C(10, REQ1), I(20, D2), C(30, REQ2), C(50, VAGUE), C(60, VAGUE), C(70, SYN)], biz, "DRV-3"],
  ["a close prompted by the interviewer is not unprompted", [C(10, REQ1), I(20, D2), C(30, REQ2), I(40, "What do you recommend?"), C(50, REC)], biz, "DRV-3"],
  ["overrun lowers DRV-5 to DRV-4", [C(10, REQ1), I(20, D2), C(30, REQ2), I(40, D1), C(50, SYN), C(70, REC)], { ...biz, overrunS: 20 }, "DRV-4"],
  // Interviewer-led reading: N counts signposted answers and a request is not required.
  ["interviewer-led: nothing signposted", [I(5, B.scripted![0]!), C(10, "I would see whether it makes money.")], { item: "B-B", kind: "business", format: "interviewer-led" }, "DRV-1"],
  ["interviewer-led: a vague request", [I(5, B.scripted![0]!), C(10, VAGUE)], { item: "B-B", kind: "business", format: "interviewer-led" }, "DRV-2"],
  [
    "interviewer-led: one signposted answer",
    [I(5, B.scripted![0]!), C(10, "Here is the equation: revenue minus cost, across clinics and weeks.")],
    { item: "B-B", kind: "business", format: "interviewer-led" },
    "DRV-3",
  ],
  [
    "interviewer-led: two signposted answers and a synthesis",
    [
      I(5, B.scripted![0]!),
      C(10, "Here is the equation: revenue minus cost, across clinics and weeks."),
      I(30, B.scripted![1]!),
      C(40, "Method: revenue minus cost for one Saturday. 40 times £90 is £3,600."),
      C(60, "So far: a Saturday pays for itself."),
    ],
    { item: "B-B", kind: "business", format: "interviewer-led" },
    "DRV-4",
  ],
  [
    "interviewer-led: the same with an unprompted close",
    [
      I(5, B.scripted![0]!),
      C(10, "Here is the equation: revenue minus cost, across clinics and weeks."),
      I(30, B.scripted![1]!),
      C(40, "Method: revenue minus cost for one Saturday. 40 times £90 is £3,600."),
      C(60, "So far: a Saturday pays for itself."),
      C(80, "My recommendation is to open on Saturdays."),
    ],
    { item: "B-B", kind: "business", format: "interviewer-led" },
    "DRV-5",
  ],
];

describe("Drive rules", () => {
  for (const [name, turns, opts, want] of cases) {
    it(`[REQ-067] ${name} gives ${want}`, () => {
      expect(ruleFor("drive", turns, opts)).toBe(want);
    });
  }
});

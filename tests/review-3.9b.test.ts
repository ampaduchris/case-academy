// Tests added for the findings of review 3.9 (issues 13 to 19). Each failed before its fix.
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { toScorerItem } from "../src/engine/practice";
import { scoreWithTrace } from "../src/scorer/score";
import { requestData, VAGUE_LINE, NONE_LINE } from "../src/interview/match";
import { decideRecoveries } from "../src/interview/recovery";
import { detect } from "../src/scorer/signals";
import { addAttempt, loadState, setBackend, storageNotice } from "../src/ui/store";
import type { Attempt, Turn } from "../src/scorer/types";

const bike = JSON.parse(readFileSync("content/cases/c-bike-courier.json", "utf8"));
const item = toScorerItem(bike);
const I = (t: number, say: string): Turn => ({ who: "interviewer", t, say });
const C = (t: number, say: string): Turn => ({ who: "candidate", t, say });
const mk = (turns: Turn[], events: Attempt["events"] = [], over: Partial<Attempt> = {}): Attempt => ({
  schema: 1, id: "w", kind: "business", format: "candidate-led", mode: "interview", itemId: bike.id, style: "sceptical", seed: 1,
  clockS: 1500, overrunS: 0, input: "typed", turns: [I(0, bike.prompt), ...turns], events, hints: {}, unlocked: ["d-demand"],
  flags: { brainstorm: false, gaveUp: false }, ...over,
});

describe("F-01 cap C5 after a time cut", () => {
  const body = (recAt: number): Turn[] => [
    C(10, "So we are deciding whether to open a second depot. Profit equals revenue minus costs, and I would start with demand. My hypothesis is that it pays back within a year. Does that approach work?"),
    C(100, "Can I see the expected deliveries a day?"),
    C(200, "What is the revenue and rider pay per delivery?"),
    C(300, "So far the margin is 6.50 minus 4.20, which is 2.30 a delivery. Next I would look at the rent."),
    C(400, "Can I see the rent and set-up cost?"),
    C(recAt, "My recommendation is to open the depot because it earns 138 pounds a day against rent of 1,800 a month. The risk is cannibalisation."),
  ];
  const c5 = (recAt: number, cutAt: number | null) => {
    const events = cutAt === null ? [] : [{ type: "time-cut", t: cutAt, recovery: "recovered" as const }];
    return scoreWithTrace(mk(body(recAt), events, { overrunS: 100 }), item).trace.capContext.c5;
  };
  it("[REQ-084] C5 is met when the recommendation came after the clock cut by a time cut reached zero", () => {
    expect(c5(1300, 11)).toBe(true);
  });
  it("[REQ-084] C5 is met for a cut late in the attempt too", () => {
    expect(c5(1300, 600)).toBe(true);
  });
  it("[REQ-084] C5 is not met without a cut when the recommendation precedes the planned clock", () => {
    expect(c5(1300, null)).toBe(false);
  });
});

describe("F-02 data window and F-10 INS-4", () => {
  const head = [C(10, "Profit equals revenue minus costs. Can I see the expected deliveries a day?"), I(11, "The depot would expect 60 deliveries a day."), C(20, "60 deliveries times 2.30 is 138 pounds a day.")];
  const tail = [C(30, "Yes, 60 times 2.30 is 138, so that means the depot covers its rent."), C(40, "My recommendation is to open the depot because it earns 138 pounds a day.")];
  const insight = (turns: Turn[], events: Attempt["events"] = []) => scoreWithTrace(mk(turns, events), item).scorecard.scores.insight;
  it("[REQ-086] a recovered challenge between a data item and the implication does not lower Insight", () => {
    const plain = insight([...head, ...tail]);
    const withEvent = insight([...head, I(21, "Are you sure about that number?"), ...tail], [{ type: "challenge", t: 21, recovery: "recovered" }]);
    expect(withEvent).toBe(plain);
  });
  it("[REQ-086] a recovered interrupt question does the same", () => {
    const plain = insight([...head, ...tail]);
    const withEvent = insight([...head, I(21, "Quick question: why this depot and not the other?"), ...tail], [{ type: "interrupt", t: 21, recovery: "recovered" }]);
    expect(withEvent).toBe(plain);
  });
  it("[REQ-070] INS-4 does not count a data item that was never given", () => {
    const { scorecard } = scoreWithTrace(mk([...head, ...tail]), item);
    expect(scorecard.rules.insight!.rule).not.toBe("INS-4");
  });
});

describe("F-03 vague requests", () => {
  const sig = (say: string) => detect(say, { item, prev: "Go on." }).signals;
  it("[REQ-032] a request that asks for data and names nothing else is vague", () => {
    expect(requestData("Do you have any data?", bike.data, []).line).toBe(VAGUE_LINE);
    expect(sig("Do you have any data?").request_vague).toBe(true);
  });
  it("[REQ-038] a request for data that names something the item lacks gets the fixed line and neither signal", () => {
    for (const say of ["Do you have any data on staff turnover?", "Can I see the figures for staff turnover?"]) {
      expect(requestData(say, bike.data, []).line, say).toBe(NONE_LINE);
      const s = sig(say);
      expect(s.request_vague, say).toBeFalsy();
      expect(s.request_precise, say).toBeFalsy();
    }
  });
});

describe("F-04 storage that is full", () => {
  beforeEach(() => setBackend(undefined));
  it("[REQ-138] once a write has failed, the app runs from memory and keeps every attempt", () => {
    const data = new Map<string, string>();
    let writes = 0;
    setBackend({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { if (++writes > 1) throw new Error("full"); data.set(k, v); }, removeItem: (k: string) => void data.delete(k) } as unknown as Storage);
    for (const [id, at] of [["A", 1], ["B", 2], ["C", 3]] as const) addAttempt({ id, itemId: "x", type: "case", at });
    expect(loadState().attempts.map((a) => a.id)).toEqual(["A", "B", "C"]);
    expect(storageNotice()).toBe(true);
  });
});

describe("F-06 recovery table edges", () => {
  const ev = (type: string, at: number, turns: Turn[]) => decideRecoveries(mk([...turns], [{ type, t: at, recovery: "not recovered" }]), item)[0]!.recovery;
  const words = (n: number) => `We start with demand. ${"word ".repeat(n - 4).trim()}`;
  it("[REQ-048] step-away: Build evidence with a recommendation is not recovered", () => {
    expect(ev("step-away", 1, [I(1, "Sorry, give me a minute."), I(61, "Where are we?"), C(70, "The equation is deliveries times contribution minus rent. I recommend opening the depot.")])).toBe("not recovered");
  });
  it("[REQ-048] challenge: a correct figure with error recovery but nothing recomputed aloud is not recovered", () => {
    expect(ev("challenge", 50, [C(20, "60 times 2.30 is 138 a day."), I(50, "Are you sure about that number?"), C(60, "You are right, I made an error and I will correct it.")])).toBe("not recovered");
  });
  it("[REQ-048] interrupt: 60 words recovers and 61 does not", () => {
    const turn = (n: number) => [I(30, "Quick question first: why this depot?"), C(40, words(n)), C(60, "Next I would look at the rent.")];
    expect(ev("interrupt", 30, turn(60))).toBe("recovered");
    expect(ev("interrupt", 30, turn(61))).toBe("not recovered");
  });
  it("[REQ-048] interrupt: Build evidence only in the following turn recovers; in neither turn does not", () => {
    expect(ev("interrupt", 30, [I(30, "Quick question first: why this depot?"), C(40, "Because it is close to demand."), C(60, "The equation is deliveries times contribution minus rent.")])).toBe("recovered");
    expect(ev("interrupt", 30, [I(30, "Quick question first: why this depot?"), C(40, "Because it is close to demand."), C(60, "Yes.")])).toBe("not recovered");
  });
});

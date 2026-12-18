import { describe, expect, it } from "vitest";
import { applyCaps, capsMet, type CapContext } from "../src/scorer/caps";
import { CAP_FIXES, SPARE_FIXES } from "../src/scorer/fixes";
import { score } from "../src/scorer";
import { CAP_TABLE } from "../src/scorer/rules";
import { isVagueRequest } from "../src/scorer/vague";
import { C, DIMS, att } from "./helpers";

const NONE: CapContext = { kind: "business", skipped: [], hints: {}, c2: false, c3: false, c5: false, c6: false, c7: false, c8: false };
const FIVES = Object.fromEntries(DIMS.map((d) => [d, 5])) as Parameters<typeof applyCaps>[0];

// Spec 8.5: each cap alone, on a scorecard of fives.
const table: [string, string[], Partial<CapContext>, Record<string, number>][] = [
  ["REQ-080", ["C1"], { skipped: ["Build"] }, { build: 1 }],
  ["REQ-081", ["C2"], { c2: true }, { compute: 2 }],
  ["REQ-082", ["C3"], { c3: true }, { conclude: 3 }],
  ["REQ-083", ["C4"], { hints: { Build: 2, Check: 0 } }, { build: 3 }],
  ["REQ-084", ["C5"], { c5: true }, { drive: 3 }],
  ["REQ-084", ["C5"], { c5: true, kind: "estimation" }, { presence: 3 }],
  ["REQ-084", ["C6"], { c6: true }, { compute: 2 }],
  ["REQ-084", ["C7"], { c7: true }, { conclude: 2 }],
  ["REQ-084", ["C8"], { c8: true }, { compute: 3, conclude: 3 }],
];

describe("each cap alone", () => {
  for (const [req, ids, ctx, want] of table) {
    it(`[${req}] ${ids[0]} (${ctx.kind ?? "business"}) lowers ${Object.keys(want).join(" and ")} and nothing else`, () => {
      const full = { ...NONE, ...ctx };
      const { scores, applied } = applyCaps(FIVES, full);
      expect(scores).toEqual({ ...FIVES, ...want });
      expect(applied).toEqual(Object.fromEntries(Object.keys(want).map((d) => [d, ids])));
      expect(capsMet(full)).toEqual(ids);
    });
  }
  it("[REQ-085] with no cap met nothing changes, an inactive dimension stays null, and a cap at the score is not listed", () => {
    expect(applyCaps(FIVES, NONE)).toEqual({ scores: FIVES, applied: {} });
    expect(capsMet(NONE)).toEqual([]);
    expect(applyCaps({ ...FIVES, conclude: null }, { ...NONE, c7: true }).scores.conclude).toBeNull();
    expect(applyCaps({ ...FIVES, conclude: 2 }, { ...NONE, c7: true }).applied).toEqual({});
  });
});

describe("fixes that name no condition", () => {
  it("[REQ-092] every cap has a fix sentence, and so does every spare", () => {
    expect(Object.keys(CAP_FIXES)).toEqual(CAP_TABLE.map((c) => c.id));
    expect(SPARE_FIXES).toHaveLength(3);
    for (const s of [...Object.values(CAP_FIXES), ...SPARE_FIXES]) expect(s).toMatch(/^[A-Z].+\.$/);
  });
});

describe("vague requests", () => {
  // Between them these use every word that REQ-032 (GATE 3.9-B) lets a vague request contain.
  const vague = [
    "Can you give me some more data, please?", "Could we have any other information?", "May I see the numbers?", "Might there be further figures available?",
    "Would you share all of that info with us?", "Will you show me what data you have?", "Do you know the figure?", "Does it have a number?", "Did you get this information from our data?",
    "Has it had any additional numbers?", "What is there in the data?", "How are the figures?", "I would like to ask for information on it, also.", "I want to look at your numbers.",
    "So, I just need information about this.", "Okay, yes, tell me the numbers and the figures or an info.", "Sorry, how much data is there, and how many numbers will be in it?", "OK, well, my data?",
  ];
  for (const s of vague) it(`[REQ-032] vague: "${s}"`, () => expect(isVagueRequest(s)).toBe(true));
  for (const s of ["Can I have the rent data?", "What are the sales figures by shop?", "Can you tell me more?", ""]) {
    it(`[REQ-032] not vague: "${s}"`, () => expect(isVagueRequest(s)).toBe(false));
  }
});

describe("scorecard notes and evidence", () => {
  it("[REQ-090] a dictated business case with data has neither note, and an estimation never mentions data", () => {
    const { attempt, item } = att([C(10, "Okay.", { durS: 2 })], { input: "dictated" });
    expect(score(attempt, item).notes).toEqual([]);
    const typed = att([C(10, "Okay.")], { kind: "business", item: "B-A" });
    expect(score(typed.attempt, typed.item).notes).toEqual(["typed attempt: Presence uses turn length only", "no data was requested"]);
  });
  it("[REQ-090] the scorecard repeats the attempt's events, and evidence is in time order", () => {
    const events = [{ type: "challenge" as const, t: 30, recovery: "recovered" as const }];
    const { attempt, item } = att([C(10, "Do we count only cafés?"), C(20, "Let me restate: cups in Leeds on one weekday.")], { events });
    const card = score(attempt, item);
    expect(card.events).toEqual(events);
    expect(card.rules.ask!.evidence.map((e) => [e.t, e.signal])).toEqual([[10, "clarifying_question"], [20, "restated"]]);
  });
});

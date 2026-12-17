// fast-check generators for scorer properties. Test code only.
import * as fc from "fast-check";
import { readFileSync } from "node:fs";
import type { Attempt, Turn } from "../src/scorer/types";
import { loadItem } from "./helpers";

const FIX = JSON.parse(readFileSync(new URL("./fixtures/signals.json", import.meta.url), "utf8")) as Record<
  string,
  { positive: { say: string }[]; negative: { say: string }[] }
>;
const POOL: string[] = [
  ...Object.values(FIX).flatMap((v) => [...v.positive, ...v.negative].map((e) => e.say)),
  "Um, so, uh, like, you know, basically it is, um, fine.",
  "My recommendation is to open on Saturdays. Two reasons: 400 cafés at 250 cups each, and a demand check of 120,000. The main risk is staffing. Next step: pilot.",
  "40 times 90 is 3,200, minus 2,200 is 1,000.",
  "First, order by shop; second, cut slow lines; third, discount late; fourth, donate; fifth, bake to order; sixth, sell by app; seventh, track waste.",
  "Okay.",
  "",
  "   ",
];
const ITEMS = ["E-A", "E-B", "E-C", "B-A", "B-B", "B-C"];
const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"] as const;
const EVENTS = ["step-away", "time-cut", "challenge", "interrupt", "skipped-final-ask"] as const;

export const arbAttempt: fc.Arbitrary<Attempt> = fc
  .record({
    itemId: fc.constantFrom(...ITEMS),
    turnCount: fc.integer({ min: 1, max: 14 }),
    says: fc.array(fc.constantFrom(...POOL), { minLength: 14, maxLength: 14 }),
    gaps: fc.array(fc.integer({ min: 1, max: 150 }), { minLength: 14, maxLength: 14 }),
    who: fc.array(fc.boolean(), { minLength: 14, maxLength: 14 }),
    dictated: fc.boolean(),
    practice: fc.boolean(),
    stage: fc.array(fc.option(fc.constantFrom(...STAGES), { nil: undefined }), { minLength: 14, maxLength: 14 }),
    overrun: fc.constantFrom(0, 0, 30),
    events: fc.array(
      fc.record({ type: fc.constantFrom(...EVENTS), t: fc.integer({ min: 1, max: 900 }), recovery: fc.constantFrom("recovered", "not recovered") as fc.Arbitrary<"recovered" | "not recovered"> }),
      { maxLength: 2 },
    ),
    hints: fc.record({ Build: fc.option(fc.integer({ min: 0, max: 3 }), { nil: undefined }), Check: fc.option(fc.integer({ min: 0, max: 2 }), { nil: undefined }) }),
    brainstorm: fc.boolean(),
    gaveUp: fc.boolean(),
    interviewerLed: fc.boolean(),
  })
  .map((r): Attempt => {
    const item = loadItem(r.itemId);
    const turns: Turn[] = [{ who: "interviewer", t: 0, say: item.prompt }];
    let t = 0;
    for (let i = 0; i < r.turnCount; i++) {
      t += r.gaps[i]!;
      const cand = r.who[i]! || i === 0;
      const say = cand ? r.says[i]! : (i % 3 === 0 && item.data[0] ? item.data[0].text : "Go ahead.");
      const turn: Turn = { who: cand ? "candidate" : "interviewer", t, say };
      if (cand && r.dictated) turn.durS = Math.max(1, Math.round(say.split(/\s+/).length / 2.5));
      if (cand && r.practice && r.stage[i]) turn.stage = r.stage[i]!;
      turns.push(turn);
    }
    const hints: Attempt["hints"] = {};
    if (r.hints.Build !== undefined) hints.Build = r.hints.Build;
    if (r.hints.Check !== undefined) hints.Check = r.hints.Check;
    return {
      schema: 1,
      id: "arb",
      kind: item.kind,
      format: r.interviewerLed ? "interviewer-led" : "candidate-led",
      mode: r.practice ? "practice" : "interview",
      itemId: r.itemId,
      style: r.practice ? null : "Standard",
      seed: null,
      clockS: item.clockS,
      overrunS: r.overrun,
      input: r.dictated ? "dictated" : "typed",
      turns,
      events: r.events,
      hints,
      unlocked: [],
      flags: { brainstorm: item.kind === "business" && r.brainstorm, gaveUp: r.gaveUp },
    };
  });

import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { ScoreError } from "../src/scorer/validate";
import { C, att } from "./helpers";

type Mut = (a: Record<string, any>) => void;
const GOOD = () => att([C(10, "Do we count only cafés?"), C(40, "My answer is about 100,000 cups.")]);

const BAD: [string, Mut, string][] = [
  ["schema 2", (a) => (a.schema = 2), "schema"],
  ["unknown kind", (a) => (a.kind = "other"), "kind"],
  ["turns not an array", (a) => (a.turns = "no"), "turns"],
  ["turn who unknown", (a) => (a.turns[1].who = "x"), "turns[1].who"],
  ["turn time negative", (a) => (a.turns[1].t = -1), "turns[1].t"],
  ["event recovery unknown", (a) => (a.events = [{ type: "challenge", t: 5, recovery: "maybe" }]), "events[0].recovery"],
  ["brainstorm flag not boolean", (a) => (a.flags.brainstorm = "yes"), "flags.brainstorm"],
  ["hint count negative", (a) => (a.hints = { Ask: -1 }), "hints.Ask"],
  ["id not a string", (a) => (a.id = ["x"]), "id"],
  ["id empty", (a) => (a.id = ""), "id"],
  ["unknown format", (a) => (a.format = "other"), "format"],
  ["unknown mode", (a) => (a.mode = "other"), "mode"],
  ["item id not a string", (a) => (a.itemId = ["x"]), "itemId"],
  ["item id empty", (a) => (a.itemId = ""), "itemId"],
  ["style a number", (a) => (a.style = 3), "style"],
  ["seed not whole", (a) => (a.seed = 1.5), "seed"],
  ["seed negative", (a) => (a.seed = -1), "seed"],
  ["seed over 32 bits", (a) => (a.seed = 4294967296), "seed"],
  ["clock of nought", (a) => (a.clockS = 0), "clockS"],
  ["clock not whole", (a) => (a.clockS = 1.5), "clockS"],
  ["overrun negative", (a) => (a.overrunS = -1), "overrunS"],
  ["overrun not whole", (a) => (a.overrunS = 1.5), "overrunS"],
  ["unknown input", (a) => (a.input = "sung"), "input"],
  ["a turn that is not an object", (a) => (a.turns[1] = null), "turns[1]"],
  ["turn time not whole", (a) => (a.turns[1].t = 1.5), "turns[1].t"],
  ["turn text missing", (a) => delete a.turns[1].say, "turns[1].say"],
  ["turn stage unknown", (a) => (a.turns[1].stage = "Guess"), "turns[1].stage"],
  ["turn length negative", (a) => (a.turns[1].durS = -1), "turns[1].durS"],
  ["turn length not whole", (a) => (a.turns[1].durS = 1.5), "turns[1].durS"],
  ["events not an array", (a) => (a.events = {}), "events"],
  ["an event that is not an object", (a) => (a.events = ["challenge"]), "events[0]"],
  ["event type empty", (a) => (a.events = [{ type: "", t: 5, recovery: "recovered" }]), "events[0].type"],
  ["event type not a string", (a) => (a.events = [{ type: ["x"], t: 5, recovery: "recovered" }]), "events[0].type"],
  ["event time negative", (a) => (a.events = [{ type: "challenge", t: -5, recovery: "recovered" }]), "events[0].t"],
  ["event time not whole", (a) => (a.events = [{ type: "challenge", t: 1.5, recovery: "recovered" }]), "events[0].t"],
  ["hints an array", (a) => (a.hints = []), "hints"],
  ["hint for an unknown stage", (a) => (a.hints = { Guess: 1 }), "hints.Guess"],
  ["hint count not whole", (a) => (a.hints = { Ask: 1.5 }), "hints.Ask"],
  ["unlocked not an array", (a) => (a.unlocked = "d1"), "unlocked"],
  ["unlocked holds a number", (a) => (a.unlocked = ["d1", 2]), "unlocked"],
  ["flags missing", (a) => delete a.flags, "flags"],
  ["gave-up flag not boolean", (a) => (a.flags.gaveUp = 1), "flags.gaveUp"],
];

const EDGE: [string, Mut][] = [
  ["seed nought", (a) => (a.seed = 0)],
  ["the largest seed", (a) => (a.seed = 4294967295)],
  ["a style", (a) => (a.style = "Standard")],
  ["no style", (a) => (a.style = null)],
  ["mixed input", (a) => (a.input = "mixed")],
  ["a turn at 0 s that lasts 0 s", (a) => Object.assign(a.turns[1], { t: 0, durS: 0, stage: "Ask" })],
  ["an event at 0 s", (a) => (a.events = [{ type: "challenge", t: 0, recovery: "not recovered" }])],
  ["no hints used on a stage", (a) => (a.hints = { Ask: 0 })],
  ["unlocked items", (a) => (a.unlocked = ["d1"])],
];

describe("attempt validation", () => {
  for (const [name, mut] of EDGE) {
    it(`[REQ-050] accepted: ${name}`, () => {
      const { attempt, item } = GOOD();
      const copy = JSON.parse(JSON.stringify(attempt));
      mut(copy);
      expect(() => score(copy, item)).not.toThrow();
    });
  }
  it("[REQ-050] a valid attempt scores", () => {
    const { attempt, item } = GOOD();
    expect(() => score(attempt, item)).not.toThrow();
  });
  for (const [name, mut, field] of BAD) {
    it(`[REQ-050] ${name} throws a typed error naming ${field}`, () => {
      const { attempt, item } = GOOD();
      const copy = JSON.parse(JSON.stringify(attempt));
      mut(copy);
      let err: unknown;
      try {
        score(copy, item);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(ScoreError);
      expect((err as ScoreError).field).toBe(field);
      expect((err as ScoreError).name).toBe("ScoreError");
      expect((err as ScoreError).message).toMatch(/^invalid attempt: \S+: must be .+/);
      expect((err as ScoreError).message).toContain(field);
    });
  }
  it("[REQ-050] with two invalid fields the first in schema order is named", () => {
    const { attempt, item } = GOOD();
    const copy = JSON.parse(JSON.stringify(attempt));
    copy.flags.gaveUp = 3;
    copy.kind = "other";
    expect(() => score(copy, item)).toThrowError(/kind/);
  });
  it("[REQ-050] a missing field and a non-object attempt are errors, not partial scorecards", () => {
    const { attempt, item } = GOOD();
    const copy = JSON.parse(JSON.stringify(attempt));
    delete copy.turns;
    expect(() => score(copy, item)).toThrow(ScoreError);
    expect(() => score(null as never, item)).toThrow(ScoreError);
  });
});

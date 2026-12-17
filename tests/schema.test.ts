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
];

describe("attempt validation", () => {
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

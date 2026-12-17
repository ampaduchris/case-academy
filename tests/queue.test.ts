import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { queue, type DrillState } from "../src/plan/drills";
import { SKILLS, freshSkills, type SkillMap } from "../src/plan/skills";

const drills = [
  { id: "a", skill: "ask" as const },
  { id: "b", skill: "build" as const },
  { id: "c", skill: "compute" as const },
  { id: "d", skill: "ask" as const },
];
const st = (dueAt: number, done = false): DrillState => ({ step: 0, dueAt, done });
const skills = (o: Record<string, number>): SkillMap => {
  const m = freshSkills() as Record<string, { e: number; measured: boolean }>;
  for (const [k, e] of Object.entries(o)) m[k] = { e, measured: true };
  return m as SkillMap;
};

describe("queue", () => {
  it("[REQ-126] due drills come first, earliest due first, then unseen drills", () => {
    const q = queue(drills, { b: st(100), a: st(50), c: st(9999) }, freshSkills(), 1000);
    expect(q.ids).toEqual(["a", "b", "d"]);
  });
  it("[REQ-126] unseen drills are ordered by the weakest skill first", () => {
    const q = queue(drills, {}, skills({ ask: 0.9, build: 0.2, compute: 0.5 }), 0);
    expect(q.ids).toEqual(["b", "c", "a", "d"]);
  });
  it("[REQ-126] a done drill never appears", () => {
    const q = queue(drills, { a: st(1, true) }, freshSkills(), 1000);
    expect(q.ids).not.toContain("a");
  });
  it("[REQ-126] with nothing due and nothing unseen, it reports when the next drill falls due", () => {
    const states = { a: st(5000), b: st(3000), c: st(9000), d: st(4000, true) };
    expect(queue(drills, states, freshSkills(), 1000)).toEqual({ ids: [], nextDueAt: 3000 });
  });
  it("[REQ-126] with every drill done there is no next time", () => {
    const states = { a: st(1, true), b: st(1, true), c: st(1, true), d: st(1, true) };
    expect(queue(drills, states, freshSkills(), 1000)).toEqual({ ids: [], nextDueAt: null });
  });
  it("[REQ-127] property P: the queue is pure and does not depend on the order drills are listed", async () => {
    const arbDrill = fc.record({ id: fc.stringMatching(/^[a-z]{1,3}$/), skill: fc.constantFrom(...SKILLS) });
    const arbState = fc.record({ step: fc.integer({ min: 0, max: 2 }), dueAt: fc.integer({ min: 0, max: 100 }), done: fc.boolean() });
    await fc.assert(
      fc.property(
        fc.uniqueArray(arbDrill, { selector: (d) => d.id, maxLength: 8 }),
        fc.dictionary(fc.stringMatching(/^[a-z]{1,3}$/), arbState),
        fc.integer({ min: 0, max: 120 }),
        fc.integer({ min: 0, max: 8 }),
        (ds, states, now, cut) => {
          const sk = freshSkills();
          const once = queue(ds, states, sk, now);
          const again = queue(ds, states, sk, now);
          const rotated = [...ds.slice(cut % (ds.length || 1)), ...ds.slice(0, cut % (ds.length || 1))];
          expect(again).toEqual(once);
          expect(queue(rotated, states, sk, now)).toEqual(once);
        },
      ),
    );
  });
});

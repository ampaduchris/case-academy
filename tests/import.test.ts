import { readdirSync, readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_IMPORT_BYTES, exportState, parseImport } from "../src/plan/portable";
import { SKILLS, type SkillMap } from "../src/plan/skills";
import { emptyState, type State } from "../src/ui/store";

const good = (): State => ({ ...emptyState(), updatedAt: 9, attempts: [{ id: "a1", itemId: "c-bike-courier", type: "case", at: 9 }] });
const withEdit = (f: (o: Record<string, unknown>) => void) => {
  const o = JSON.parse(exportState(good())) as Record<string, unknown>;
  f(o);
  return JSON.stringify(o);
};
const reason = (text: string) => {
  const r = parseImport(text);
  expect(r.ok).toBe(false);
  return r.ok ? "" : r.reason;
};

describe("import", () => {
  it("[REQ-140] a valid file shows its counts and updatedAt and returns the state", () => {
    const r = parseImport(exportState(good()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.counts).toEqual({ attempts: 1, drills: 0, sprints: 0 });
    expect(r.updatedAt).toBe(9);
    expect(r.state.attempts[0]!.itemId).toBe("c-bike-courier");
  });
  it("[REQ-141] rejects a file that is not JSON", () => {
    expect(reason("{not json")).toMatch(/not JSON/i);
  });
  it("[REQ-141] rejects a missing schema", () => {
    expect(reason(withEdit((o) => delete o.schema))).toMatch(/schema/i);
  });
  it("[REQ-141] rejects an unknown schema", () => {
    expect(reason(withEdit((o) => (o.schema = 2)))).toMatch(/schema/i);
  });
  it("[REQ-141] rejects a file that fails validation and names the field", () => {
    expect(reason(withEdit((o) => (o.attempts = "many")))).toMatch(/attempts/);
    expect(reason(withEdit((o) => (o.attempts = [{ id: 3 }])))).toMatch(/attempts/);
  });
  it("[REQ-141] rejects a file larger than 5 megabytes", () => {
    expect(MAX_IMPORT_BYTES).toBe(5 * 1024 * 1024);
    expect(reason(" ".repeat(MAX_IMPORT_BYTES + 1))).toMatch(/5 megabytes/i);
  });
  it("[REQ-141] rejects a bad skill map, drill state or unfinished attempt", () => {
    expect(reason(withEdit((o) => (o.skills = { ask: { e: 4, measured: true } })))).toMatch(/skills/);
    expect(reason(withEdit((o) => (o.drills = { x: { step: "a" } })))).toMatch(/drills/);
    expect(reason(withEdit((o) => (o.current = { session: { turns: "no" }, elapsedS: 1 })))).toMatch(/current/);
  });
  it("[REQ-142] imported text stays text: a hostile turn survives as a string and the interface never sets markup", () => {
    const hostile = "<img src=x onerror=alert(1)>";
    const text = withEdit((o) => {
      o.attempts = [{ id: "h", itemId: hostile, type: "case", at: 1 }];
      o.current = { session: { id: "s", itemId: "c-bike-courier", turns: [{ who: "candidate", say: hostile, t: 1 }] }, elapsedS: 1 };
    });
    const r = parseImport(text);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.attempts[0]!.itemId).toBe(hostile);
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    for (const f of walk(new URL("../src", import.meta.url).pathname)) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML/);
    }
  });
  it("[REQ-143] property P: export then import gives a deeply equal state", async () => {
    const word = fc.stringMatching(/^[a-z0-9-]{1,8}$/);
    const e = fc.integer({ min: 0, max: 1000 }).map((n) => n / 1000);
    const arbSkills = fc.tuple(...SKILLS.map(() => fc.record({ e, measured: fc.boolean() }))).map(
      (xs) => Object.fromEntries(SKILLS.map((s, i) => [s, xs[i]!])) as SkillMap,
    );
    const arbState = fc.record({
      schema: fc.constant(1 as const),
      updatedAt: fc.integer({ min: 0, max: 2e12 }),
      attempts: fc.array(
        fc.record({ id: word, itemId: word, type: word, at: fc.integer({ min: 0, max: 2e12 }) }),
        { maxLength: 6 },
      ),
      sprints: fc.array(
        fc.record({
          id: word, seed: fc.integer({ min: 0, max: 4294967295 }), at: fc.integer({ min: 0, max: 2e12 }),
          results: fc.array(
            fc.record({ familyId: word, group: word, outcome: fc.constantFrom("right", "wrong", "time"), ms: fc.integer({ min: 0, max: 20000 }) }),
            { maxLength: 10 },
          ),
        }),
        { maxLength: 3 },
      ),
      drills: fc.dictionary(word, fc.record({ step: fc.integer({ min: 0, max: 2 }), dueAt: fc.integer({ min: 0, max: 2e12 }), done: fc.boolean() })),
      skills: arbSkills,
      diagnostic: fc.constant(null),
      current: fc.constant(null),
    });
    await fc.assert(
      fc.property(arbState, (s) => {
        const r = parseImport(exportState(s as State));
        expect(r.ok).toBe(true);
        if (r.ok) expect(r.state).toEqual(s);
      }),
    );
  });
});

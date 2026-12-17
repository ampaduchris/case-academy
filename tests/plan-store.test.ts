import { beforeEach, describe, expect, it } from "vitest";
import { applySpacing } from "../src/plan/drills";
import { freshSkills } from "../src/plan/skills";
import { startProgress, recordPart } from "../src/plan/diagnostic";
import { KEY, clearAll, completeDiagnostic, loadState, replaceState, saveDiagnostic, saveDrillResult, setBackend, storageNotice } from "../src/ui/store";

function memoryStorage() {
  const data = new Map<string, string>();
  let writes = 0;
  return {
    storage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { writes++; data.set(k, v); }, removeItem: (k: string) => void data.delete(k) } as unknown as Storage,
    data,
    writes: () => writes,
  };
}

describe("plan state", () => {
  beforeEach(() => setBackend(undefined));
  it("[REQ-136] the state is written after every part of the diagnostic and every drill result", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    let p = startProgress("dx-sample-a");
    saveDiagnostic(p);
    p = recordPart(p, { kind: "opening", ask: 3, build: 3 });
    saveDiagnostic(p);
    p = recordPart(p, { kind: "estimation", compute: 3, check: 3 });
    saveDiagnostic(p);
    expect(m.writes()).toBe(3);
    saveDrillResult("dr-a", applySpacing(undefined, 0.9, 1000), freshSkills());
    saveDrillResult("dr-b", applySpacing(undefined, 0.2, 1000), freshSkills());
    expect(m.writes()).toBe(5);
    expect(JSON.parse(m.data.get(KEY)!).drills["dr-a"].step).toBe(1);
    expect(loadState().diagnostic?.next).toBe(2);
  });
  it("[REQ-136] finishing the diagnostic stores the skill map and clears the progress in one write", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    saveDiagnostic(startProgress("dx-sample-a"));
    const before = m.writes();
    completeDiagnostic(freshSkills());
    expect(m.writes()).toBe(before + 1);
    expect(loadState().diagnostic).toBeNull();
    expect(loadState().skills.ask.e).toBe(0.5);
  });
  it("[REQ-144] delete all data removes the stored state", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    saveDrillResult("dr-a", applySpacing(undefined, 1, 1), freshSkills());
    expect(m.data.has(KEY)).toBe(true);
    clearAll();
    expect(m.data.has(KEY)).toBe(false);
    expect(loadState().attempts).toEqual([]);
    expect(loadState().drills).toEqual({});
  });
  it("[REQ-140] import replaces the state in one write", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    replaceState({ ...loadState(), updatedAt: 77, attempts: [{ id: "i", itemId: "c-1", type: "case", at: 77 }] });
    expect(m.writes()).toBe(1);
    expect(loadState().updatedAt).toBe(77);
  });
  it("[REQ-138] with storage unavailable the plan state stays in memory and the notice shows", () => {
    setBackend(null);
    saveDrillResult("dr-a", applySpacing(undefined, 1, 1), freshSkills());
    expect(loadState().drills["dr-a"]).toBeDefined();
    expect(storageNotice()).toBe(true);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { KEY, addSprint, clearCurrent, loadCurrent, loadState, saveCurrent, setBackend, storageNotice } from "../src/ui/store";
import { startSession, takeTurn } from "../src/interview/engine";
import { bike } from "./interview-helpers";

function memoryStorage() {
  const data = new Map<string, string>();
  let writes = 0;
  return {
    storage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { writes++; data.set(k, v); }, removeItem: (k: string) => void data.delete(k) } as unknown as Storage,
    data,
    writes: () => writes,
  };
}
const play = (n: number) => {
  let s = startSession({ id: "s", item: bike, style: "standard", seed: 3, pressure: false });
  const saved: typeof s[] = [];
  for (let k = 1; k <= n; k++) {
    s = takeTurn(s, bike, `Turn ${k}.`, k * 20);
    saved.push(s);
  }
  return saved;
};

describe("state", () => {
  beforeEach(() => setBackend(undefined));
  it("[REQ-135] all state sits under one key as JSON with schema 1 and updatedAt", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    saveCurrent(play(1)[0]!, 20);
    expect([...m.data.keys()]).toEqual([KEY]);
    expect(KEY).toBe("case-academy:v1");
    const parsed = JSON.parse(m.data.get(KEY)!);
    expect(parsed.schema).toBe(1);
    expect(typeof parsed.updatedAt).toBe("number");
  });
  it("[REQ-136] state is written after every candidate turn and every sprint item", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    for (const s of play(3)) saveCurrent(s, s.turns.length);
    expect(m.writes()).toBe(3);
    addSprint({ id: "sp", seed: 1, at: 1, results: [{ familyId: "f", group: "g", outcome: "right", ms: 900 }] });
    expect(m.writes()).toBe(4);
    expect(loadState().sprints.length).toBe(1);
  });
  it("[REQ-137] a saved attempt reloads with its turns, plan, unlocked data and elapsed time", () => {
    const m = memoryStorage();
    setBackend(m.storage);
    let s = startSession({ id: "s", item: bike, style: "time-pressed", seed: 1, pressure: true });
    s = takeTurn(s, bike, "Can I see the deliveries?", 70);
    saveCurrent(s, 120);
    setBackend(m.storage);
    const back = loadCurrent()!;
    expect(back.session).toEqual(s);
    expect(back.elapsedS).toBe(120);
    clearCurrent();
    expect(loadCurrent()).toBeNull();
  });
  it("[REQ-138] with storage unavailable the app runs in memory, shows a notice and loses no turn", () => {
    setBackend({ getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); }, removeItem: () => { throw new Error("denied"); } } as unknown as Storage);
    const all = play(3);
    for (const s of all) saveCurrent(s, 1);
    expect(storageNotice()).toBe(true);
    expect(loadCurrent()!.session.turns.filter((t) => t.who === "candidate").length).toBe(3);
  });
  it("[REQ-138] working storage shows no notice", () => {
    setBackend(memoryStorage().storage);
    saveCurrent(play(1)[0]!, 1);
    expect(storageNotice()).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { SPRINT_ITEM_S, SPRINT_LENGTH, describeResult, gradeItem, newSprint, record, summarise, type Sprint } from "../src/interview/sprint";
import type { MathsFamily } from "../src/maths/sprint";

const dir = new URL("../content/maths/", import.meta.url);
const families = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);

describe("sprint", () => {
  it("[REQ-110] a sprint is 10 items of 20 seconds", () => {
    const sp = newSprint(families, 5);
    expect(SPRINT_LENGTH).toBe(10);
    expect(SPRINT_ITEM_S).toBe(20);
    expect(sp.items.length).toBe(10);
  });
  it("[REQ-110] [REQ-117] an item that runs out is marked time; each result stores family, group, outcome and milliseconds", () => {
    let sp: Sprint = newSprint(families, 5);
    const it0 = sp.items[0]!;
    sp = record(sp, gradeItem(it0, it0.reference.toString(), 4200));
    sp = record(sp, gradeItem(sp.items[1]!, null, 20000));
    expect(sp.results[0]).toEqual({ familyId: it0.familyId, group: it0.group, outcome: "right", ms: 4200 });
    expect(sp.results[1]).toMatchObject({ outcome: "time", ms: 20000 });
  });
  it("[REQ-117] the summary counts right and takes the median time of answered items only", () => {
    const sp: Sprint = { ...newSprint(families, 1), results: [
      { familyId: "a", group: "g", outcome: "right", ms: 3000 },
      { familyId: "b", group: "g", outcome: "wrong", ms: 9000 },
      { familyId: "c", group: "g", outcome: "time", ms: 20000 },
      { familyId: "d", group: "g", outcome: "right", ms: 5000 },
    ] };
    expect(summarise(sp)).toEqual({ right: 2, answered: 3, medianMs: 5000 });
    expect(summarise({ ...sp, results: [{ familyId: "c", group: "g", outcome: "time", ms: 20000 }] }).medianMs).toBeNull();
  });
  it("[REQ-115] after each item the result shows the outcome, question, formatted reference and method line", () => {
    const share = families.find((f) => f.id === "mf-share-of-total")!;
    const it0 = { ...newSprint([share], 5).items[0]!, reference: 288000.5, dp: 0 };
    const d = describeResult(it0, "wrong");
    expect(d).toEqual({ outcome: "wrong", question: it0.question, reference: "288,001", method: it0.method });
  });
  it("[REQ-118] a sprint may be limited to chosen groups", () => {
    const sp = newSprint(families, 5, ["shares"]);
    expect(new Set(sp.items.map((i) => i.group))).toEqual(new Set(["shares"]));
  });
  it("[REQ-110] an unparseable answer is wrong, not an error", () => {
    const sp = newSprint(families, 5);
    expect(gradeItem(sp.items[0]!, "banana", 1000).outcome).toBe("wrong");
  });
});

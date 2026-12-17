import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PART_KINDS, diagnosticEstimates, finishDiagnostic, recordPart, startProgress, type PartResult } from "../src/plan/diagnostic";

const results: PartResult[] = [
  { kind: "opening", ask: 5, build: 3 },
  { kind: "estimation", compute: 1, check: 2 },
  { kind: "chart", share: 0.5 },
  { kind: "sprint", right: 7, total: 10 },
  { kind: "conclusion", conclude: 4 },
];
const form = JSON.parse(readFileSync(new URL("../content/diagnostic/dx-sample-a.json", import.meta.url), "utf8"));

describe("diagnostic", () => {
  it("[REQ-120] the form has five parts in the fixed order, the sprint with a fixed seed", () => {
    expect([...PART_KINDS]).toEqual(["opening", "estimation", "chart", "sprint", "conclusion"]);
    expect(form.parts.map((p: { kind: string }) => p.kind)).toEqual([...PART_KINDS]);
    expect(Number.isInteger(form.parts[3].seed)).toBe(true);
  });
  it("[REQ-121] a fixed set of part results gives the recorded eight estimates", () => {
    const m = diagnosticEstimates(results);
    expect(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.e]))).toEqual({
      ask: 1, build: 0.5, drive: 0.5, compute: 0, check: 0.25, insight: 0.5, conclude: 0.75, maths: 0.7,
    });
  });
  it("[REQ-121] a skill no part measured is not yet measured", () => {
    const m = diagnosticEstimates(results);
    expect(m.drive).toEqual({ e: 0.5, measured: false });
    expect(m.ask.measured).toBe(true);
  });
  it("[REQ-120] parts are recorded in order, one at a time, and the form can resume at a boundary", () => {
    let p = startProgress("dx-sample-a");
    expect(p.next).toBe(0);
    p = recordPart(p, results[0]!);
    expect(p.next).toBe(1);
    const resumed = JSON.parse(JSON.stringify(p));
    expect(recordPart(resumed, results[1]!).next).toBe(2);
    expect(() => recordPart(p, results[3]!)).toThrow(/order/);
  });
  it("[REQ-120] the estimates exist only after all five parts", () => {
    let p = startProgress("dx-sample-a");
    for (const r of results.slice(0, 4)) p = recordPart(p, r);
    expect(() => finishDiagnostic(p)).toThrow();
    p = recordPart(p, results[4]!);
    expect(finishDiagnostic(p).maths.e).toBe(0.7);
  });
});

// Version 1.0 content counts (spec REQ-171).
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { MINIMUMS, SKILLS, countProblems, formatProblem, loadItems } from "../scripts/lint-content";

const CONTENT = join(new URL("..", import.meta.url).pathname, "content");
const items = loadItems(CONTENT);
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const problems = (xs: typeof items) => countProblems(xs).map(formatProblem);

describe("content counts", () => {
  it("[REQ-171] the committed content meets every count", () => {
    expect(problems(items)).toEqual([]);
  });
  it("[REQ-171] the counts are 8 cases, 8 estimations, 6 chart sets, 12 families, 24 drills, 2 audio, 1 diagnostic", () => {
    expect(MINIMUMS).toEqual({ case: 8, estimation: 8, chart: 6, maths: 12, drill: 24, audio: 2, diagnostic: 1 });
    const n = (t: string) => items.filter((i) => (i.json as any).type === t).length;
    for (const [type, min] of Object.entries(MINIMUMS)) expect(n(type), type).toBeGreaterThanOrEqual(min);
  });
  it("[REQ-171] the maths families span at least 6 groups", () => {
    const groups = new Set(items.filter((i) => (i.json as any).type === "maths").map((i) => (i.json as any).group));
    expect(groups.size).toBeGreaterThanOrEqual(6);
  });
  it("[REQ-171] each of the eight skills has at least two drills", () => {
    expect(SKILLS).toHaveLength(8);
    for (const s of SKILLS) {
      const n = items.filter((i) => (i.json as any).type === "drill" && (i.json as any).skill === s).length;
      expect(n, s).toBeGreaterThanOrEqual(2);
    }
  });
  it("[REQ-171] a content set with seven cases fails and names the count", () => {
    let kept = 0;
    const probe = items.filter((x) => (x.json as any).type !== "case" || ++kept <= 7);
    expect(problems(probe).join("\n")).toMatch(/7 case items, at least 8 needed/);
  });
  it("[REQ-171] maths families squeezed into five groups fail", () => {
    let k = 0;
    const squashed = items.map((x) => ((x.json as any).type === "maths" ? { ...x, json: { ...(clone(x.json) as any), group: `g${k++ % 5}`.replace(/\d/, (d) => "abcde"[Number(d)]!) } } : x));
    expect(problems(squashed).join("\n")).toMatch(/5 groups, at least 6 needed/);
  });
  it("[REQ-171] a skill with one drill fails", () => {
    const drills = items.filter((x) => (x.json as any).type === "drill" && (x.json as any).skill === "check");
    const drop = new Set(drills.slice(1).map((d) => d.file));
    expect(problems(items.filter((x) => !drop.has(x.file))).join("\n")).toMatch(/1 drills for check, at least 2 needed/);
  });
  it("[REQ-171] a diagnostic part that points at a missing item fails", () => {
    const bad = items.map((x) => {
      if ((x.json as any).type !== "diagnostic") return x;
      const j: any = clone(x.json);
      j.parts[1].ref = "e-does-not-exist";
      return { ...x, json: j };
    });
    expect(problems(bad).join("\n")).toMatch(/parts\[1\]\.ref: no estimation with id e-does-not-exist/);
  });
});

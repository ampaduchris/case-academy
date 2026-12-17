import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evalFormula } from "../src/maths/sprint";
import { TYPE_DIRS, formatProblem, lintDir, lintItems, type Problem } from "../scripts/lint-content";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTENT = join(ROOT, "content");
const load = (dir: string, i = 0): any => {
  const f = readdirSync(join(CONTENT, dir)).filter((x) => x.endsWith(".json")).sort()[i]!;
  return JSON.parse(readFileSync(join(CONTENT, dir, f), "utf8"));
};
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const fields = (p: Problem[]) => p.map((x) => x.field);

describe("content schema", () => {
  it("[REQ-170] there are seven content types", () => {
    expect(Object.keys(TYPE_DIRS).sort()).toEqual(["audio", "case", "chart", "diagnostic", "drill", "estimation", "maths"]);
  });
  it("[REQ-170] every committed content file validates against its schema", () => {
    expect(lintDir(CONTENT).map(formatProblem)).toEqual([]);
  });
  for (const [type, dir] of Object.entries(TYPE_DIRS)) {
    it(`[REQ-170] ${type}: at least two sample items, each with origin original`, () => {
      const files = readdirSync(join(CONTENT, dir)).filter((f) => f.endsWith(".json"));
      expect(files.length).toBeGreaterThanOrEqual(2);
      for (const f of files) {
        const json = JSON.parse(readFileSync(join(CONTENT, dir, f), "utf8"));
        expect(json.type).toBe(type);
        expect(json.origin).toBe("original");
      }
    });
  }
  const broken: [string, string, (x: any) => void, string][] = [
    ["case", "cases", (x) => delete x.topics, "topics"],
    ["case", "cases", (x) => (x.data = x.data.slice(0, 3)), "data"],
    ["case", "cases", (x) => delete x.key.Check, "key.Check"],
    ["estimation", "estimations", (x) => (x.tolerance = 1.1), "tolerance"],
    ["chart", "charts", (x) => (x.insights = []), "insights"],
    ["maths", "maths", (x) => (x.tol = -1), "tol"],
    ["drill", "drills", (x) => (x.skill = "charm"), "skill"],
    ["audio", "audio", (x) => (x.chapters = []), "chapters"],
    ["diagnostic", "diagnostic", (x) => (x.parts = x.parts.slice(0, 2)), "parts"],
    ["case", "cases", (x) => (x.origin = "casebook"), "origin"],
  ];
  for (const [type, dir, mutate, field] of broken) {
    it(`[REQ-170] a broken ${type} fixture fails and names the file and the field ${field}`, () => {
      const x = clone(load(dir));
      mutate(x);
      const file = `fixtures/${type}-broken.json`;
      const problems = lintItems([{ file, json: x }]);
      expect(problems.length).toBeGreaterThan(0);
      expect(problems.some((p) => p.file === file && (p.field === field || p.field.startsWith(field)))).toBe(true);
      expect(formatProblem(problems[0]!)).toContain(file);
    });
  }
  it("[REQ-170] an unknown type and invalid JSON are problems, not crashes", () => {
    expect(lintItems([{ file: "x.json", json: { type: "poem" } }]).length).toBe(1);
    expect(lintItems([{ file: "y.json", json: 12 }]).length).toBe(1);
  });
  it("[REQ-170] the build runs the content lint, and the lint exits 1 on an invalid file naming the file and field", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    expect(pkg.scripts.build).toContain("lint-content");
    const tmp = mkdtempSync(join(tmpdir(), "content-"));
    cpSync(CONTENT, tmp, { recursive: true });
    const f = readdirSync(join(tmp, "cases"))[0]!;
    const x = JSON.parse(readFileSync(join(tmp, "cases", f), "utf8"));
    delete x.prompt;
    writeFileSync(join(tmp, "cases", f), JSON.stringify(x));
    const bad = spawnSync("node", [join(ROOT, "scripts", "lint-content.ts"), tmp], { encoding: "utf8" });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain(f);
    expect(bad.stderr).toContain("prompt");
    const good = spawnSync("node", [join(ROOT, "scripts", "lint-content.ts"), CONTENT], { encoding: "utf8" });
    expect(good.status).toBe(0);
    mkdirSync(join(tmp, "empty"), { recursive: true });
  });
});

describe("keyword collisions", () => {
  const caseA = () => clone(load("cases"));
  it("[REQ-174] a keyword shared by two data items fails and names the case, the keyword and both places", () => {
    const x = caseA();
    const kw = x.data[0].keywords[0];
    x.data[1].keywords.push(kw);
    const p = lintItems([{ file: "cases/x.json", json: x }]);
    expect(p).toHaveLength(1);
    const msg = formatProblem(p[0]!);
    expect(msg).toContain(x.id);
    expect(msg).toContain(`"${kw}"`);
    expect(msg).toContain(x.data[0].id);
    expect(msg).toContain(x.data[1].id);
  });
  it("[REQ-174] a data keyword that is also a clarification match term fails and names both places", () => {
    const x = caseA();
    const term = x.topics[0].terms[0];
    x.data[2].keywords.push(term);
    const p = lintItems([{ file: "cases/x.json", json: x }]);
    expect(p).toHaveLength(1);
    const msg = formatProblem(p[0]!);
    expect(msg).toContain(x.id);
    expect(msg).toContain(`"${term}"`);
    expect(msg).toContain(x.data[2].id);
    expect(msg).toContain(x.topics[0].id);
  });
  it("[REQ-174] a stem and a word it matches collide, and the comparison ignores case", () => {
    const x = caseA();
    x.data[0].keywords = ["Maintenance*"];
    x.data[1].keywords = ["maintenance"];
    expect(lintItems([{ file: "cases/x.json", json: x }]).length).toBe(1);
  });
  it("[REQ-174] the committed cases have no collision", () => {
    for (const f of readdirSync(join(CONTENT, "cases")).filter((n) => n.endsWith(".json"))) {
      const x = JSON.parse(readFileSync(join(CONTENT, "cases", f), "utf8"));
      expect(lintItems([{ file: f, json: x }])).toEqual([]);
    }
  });
});

describe("sample content arithmetic", () => {
  // Not a tagged requirement here: the full number lint is a later session. This keeps the samples honest.
  it("every derived number in the samples recomputes within its tolerance", () => {
    const bad: string[] = [];
    const run = (id: string, inputs: any[], steps: any[]) => {
      const env: Record<string, number> = Object.fromEntries(inputs.map((i) => [i.id, i.value]));
      for (const s of steps) {
        const v = evalFormula(s.formula, env);
        env[s.id] = v;
        const tol = s.tol ?? 0.001;
        if (Math.abs(v - s.expected) > Math.abs(s.expected) * tol + 1e-9) bad.push(`${id}.${s.id}: ${v} vs ${s.expected}`);
      }
      return env;
    };
    for (const f of readdirSync(join(CONTENT, "cases")).filter((n) => n.endsWith(".json"))) {
      const c = JSON.parse(readFileSync(join(CONTENT, "cases", f), "utf8"));
      run(c.id, c.inputs, c.steps);
    }
    for (const f of readdirSync(join(CONTENT, "estimations")).filter((n) => n.endsWith(".json"))) {
      const e = JSON.parse(readFileSync(join(CONTENT, "estimations", f), "utf8"));
      for (const d of Object.values<any>(e.depths)) run(e.id, e.inputs, d.steps);
      const env = run(e.id, e.inputs, e.depths.quick.steps);
      const ref = evalFormula(e.reference.formula, env);
      if (Math.abs(ref - e.reference.expected) > e.reference.expected * 0.001) bad.push(`${e.id}.reference`);
      const chk = evalFormula(e.check.formula, env);
      if (Math.abs(chk - e.check.expected) > e.check.expected * 0.001) bad.push(`${e.id}.check`);
      const full = e.depths.full.steps.at(-1).expected;
      const r = (a: number, b: number) => Math.max(a, b) / Math.min(a, b);
      if (r(full, e.reference.expected) > e.tolerance || r(chk, e.reference.expected) > e.tolerance) bad.push(`${e.id}.depths`);
    }
    expect(bad).toEqual([]);
  });
});

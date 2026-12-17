// Session 3.2 exit test: the rubric bands in docs/spec.md are testable.
// Every rubric dimension has five rule rows with a condition, every dimension's
// rules are owned by a MUST that names one test per rule and its boundary pairs,
// every cap is owned by a MUST, and every MUST names the test that proves it.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { cells, isMandatory, parseSpec } from "../scripts/trace";

const SPEC = readFileSync("docs/spec.md", "utf8");
const REQS = parseSpec(SPEC);
const byId = new Map(REQS.map((r) => [r.id, r]));

/** The lines of the section whose heading starts with `heading`, up to the next heading of the same or higher level. */
function section(heading: string): string[] {
  const lines = SPEC.split("\n");
  const start = lines.findIndex((l) => l.startsWith(heading));
  if (start < 0) throw new Error(`no heading ${heading}`);
  const depth = heading.indexOf(" ");
  const end = lines.findIndex((l, i) => i > start && /^#+ /.test(l) && l.indexOf(" ") <= depth);
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

const rows = (lines: string[]) =>
  lines.filter((l) => l.startsWith("| ") && !/^\| -/.test(l)).map(cells);

/** Section 4: id, name and the descriptors at 1, 3 and 5. */
const DIMENSIONS = rows(section("## 4. "))
  .filter((c) => c.length === 7 && c[0] !== "Id")
  .map(([id, name, , , d1, d3, d5]) => ({ id: id!, name: name!, descriptors: [d1!, d3!, d5!] }));

/** Section 8.4: rule rows grouped by prefix, in document order. */
const RULES = new Map<string, { score: number; rule: string; condition: string }[]>();
for (const c of rows(section("### 8.4 "))) {
  const m = /^([A-Z]{3})-(\d)$/.exec(c[1] ?? "");
  if (c.length !== 3 || !m) continue;
  const list = RULES.get(m[1]!) ?? [];
  list.push({ score: Number(c[0]), rule: c[1]!, condition: c[2]! });
  RULES.set(m[1]!, list);
}

/** Section 15.2: dimension name, rule prefix, owning requirement, boundary pairs. */
const BANDS = rows(section("### 15.2 "))
  .filter((c) => c.length === 4 && c[0] !== "Dimension")
  .map(([name, rules, req, pairs]) => ({ name: name!, prefix: (rules ?? "").slice(0, 3), req: req!, pairs: pairs! }));

describe("spec: rubric bands are testable (session 3.2 exit test)", () => {
  test("section 4 defines nine dimensions, each with descriptors at 1, 3 and 5", () => {
    expect(DIMENSIONS.map((d) => d.id)).toEqual([
      "ask", "build", "drive", "compute", "check", "insight", "create", "conclude", "presence",
    ]);
    for (const d of DIMENSIONS) for (const text of d.descriptors) expect(text.length, d.id).toBeGreaterThan(3);
  });

  test("every dimension has rule rows 5, 4, 3, 2, 1 in that order, each with its own condition", () => {
    expect(RULES.size).toBe(9);
    for (const [prefix, list] of RULES) {
      expect(list.map((r) => r.score), prefix).toEqual([5, 4, 3, 2, 1]);
      expect(list.map((r) => r.rule), prefix).toEqual([5, 4, 3, 2, 1].map((n) => `${prefix}-${n}`));
      for (const r of list) expect(r.condition.length, r.rule).toBeGreaterThan(5);
      expect(new Set(list.map((r) => r.condition)).size, prefix).toBe(5);
    }
  });

  test("every dimension maps to one rule table and one MUST that tests each rule and its boundary pairs", () => {
    expect(BANDS.map((b) => b.name)).toEqual(DIMENSIONS.map((d) => d.name));
    expect(new Set(BANDS.map((b) => b.prefix))).toEqual(new Set(RULES.keys()));
    for (const b of BANDS) {
      const r = byId.get(b.req);
      expect(r, b.req).toBeDefined();
      expect(isMandatory(r!.level), b.req).toBe(true);
      expect(r!.text, b.req).toContain(`${b.prefix}-1 to ${b.prefix}-5`);
      expect(r!.proof, b.req).toMatch(/one (minimal transcript )?per rule/);
      expect(r!.proof, b.req).toMatch(/pairs?:/);
      expect(b.pairs.length, b.name).toBeGreaterThan(3);
    }
  });

  test("every cap of section 8.5 is owned by a MUST", () => {
    const caps = rows(section("### 8.5 "))
      .map((c) => /^(C\d) /.exec(c[0] ?? "")?.[1])
      .filter((x): x is string => Boolean(x));
    expect(caps).toEqual(["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]);
    const owned = new Set<string>();
    for (const r of REQS) {
      if (isMandatory(r.level) && /\bCaps? C\d/.test(r.text)) for (const m of r.text.matchAll(/\bC(\d)\b/g)) owned.add(`C${m[1]}`);
    }
    expect([...owned].sort()).toEqual(caps);
  });

  test("every MUST and MUST NOT names its proof with a test layer", () => {
    const layer = /(^|[ ;(])[UPLEX] [`a-z]|^P property|^P[: ]/;
    const missing = REQS.filter((r) => isMandatory(r.level) && !layer.test(r.proof)).map((r) => r.id);
    expect(missing).toEqual([]);
  });

  test("every scope bullet of section 15.1 maps to existing MUSTs", () => {
    const scope = rows(section("### 15.1 ")).filter((c) => c.length === 2 && c[0] !== "Scope bullet");
    expect(scope.length).toBeGreaterThanOrEqual(19);
    for (const [bullet, list] of scope) {
      const ids: string[] = [];
      for (const part of (list ?? "").split(", ")) {
        const range = /^(?:REQ-)?(\d{3}) to (\d{3})$/.exec(part);
        const single = /^(?:REQ-)?(\d{3})$/.exec(part);
        expect(range ?? single, `${bullet}: "${part}"`).toBeTruthy();
        if (single) {
          // a single id must exist
          ids.push(`REQ-${single[1]}`);
          expect(byId.has(`REQ-${single[1]}`), `${bullet}: REQ-${single[1]}`).toBe(true);
        } else if (range) {
          // a range may span gaps in the numbering; its ends must exist
          expect(byId.has(`REQ-${range[1]}`) && byId.has(`REQ-${range[2]}`), `${bullet}: ${part}`).toBe(true);
          for (let n = Number(range[1]); n <= Number(range[2]); n++) {
            const id = `REQ-${String(n).padStart(3, "0")}`;
            if (byId.has(id)) ids.push(id);
          }
        }
      }
      expect(ids.length, bullet).toBeGreaterThan(0);
      for (const id of ids) expect(isMandatory(byId.get(id)!.level), `${bullet}: ${id}`).toBe(true);
    }
  });
});

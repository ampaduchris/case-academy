import { describe, expect, test } from "vitest";
import { parseSpec, tagsInSource, trace, type Requirement } from "../scripts/trace";

const req = (id: string, level: Requirement["level"] = "MUST"): Requirement => ({
  id,
  level,
  text: "x",
  proof: "U `x.test`",
});

describe("trace script (spec section 2)", () => {
  test("reads requirement rows and their levels", () => {
    const md = [
      "| Id | Level | Requirement | Proof |",
      "| REQ-001 | MUST | Does a thing. | U `a.test` |",
      "| REQ-002 | MUST NOT | Never does b. | L `b.test` |",
      "| REQ-003 | SHOULD | Might do c. | None required. |",
      "| Not | a | requirement | row |",
    ].join("\n");
    expect(parseSpec(md).map((r) => [r.id, r.level])).toEqual([
      ["REQ-001", "MUST"],
      ["REQ-002", "MUST NOT"],
      ["REQ-003", "SHOULD"],
    ]);
  });

  test("rejects a row with an unknown level or a wrong cell count", () => {
    expect(() => parseSpec("| REQ-001 | MUSt | x | y |")).toThrow(/unknown level/);
    expect(() => parseSpec("| REQ-001 | MUST | x |")).toThrow(/malformed/);
  });

  test("reads tags from it and test titles only, one or several per title", () => {
    // Written in upper case so that the trace's own scan of this file finds no tags here.
    const src = [
      'IT("[REQ-052] scores are integers", () => {});',
      "TEST('[REQ-012] [REQ-013] empty stage', () => {});",
      "TEST.skip(`[REQ-090, REQ-091] shape`, () => {});",
      'describe("[REQ-099] a describe title is not a test", () => {});',
      "// REQ-098 in a comment is not a tag",
      'TEST("REQ-097 without brackets is not a tag", () => {});',
    ]
      .join("\n")
      .replace(/\bIT\(/g, "it(")
      .replace(/\bTEST(?=[.(])/g, "test");
    expect(tagsInSource(src).sort()).toEqual(["REQ-012", "REQ-013", "REQ-052", "REQ-090", "REQ-091"]);
  });

  test("fails on a MUST with no test that is not pending", () => {
    const r = trace([req("REQ-001"), req("REQ-002", "MUST NOT")], new Map([["REQ-001", 1]]), []);
    expect(r.errors).toEqual(["REQ-002: MUST NOT with no test"]);
    expect(r.rows.map((x) => x.status)).toEqual(["tested", "untested"]);
  });

  test("passes when every untested MUST is pending, and a SHOULD needs no test", () => {
    const r = trace([req("REQ-001"), req("REQ-002", "SHOULD")], new Map(), ["REQ-001"]);
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => x.status)).toEqual(["pending", "optional"]);
  });

  test("fails when a pending id already has a test, so the list shrinks", () => {
    const r = trace([req("REQ-001")], new Map([["REQ-001", 2]]), ["REQ-001"]);
    expect(r.errors).toEqual(["REQ-001: has a test but is still pending; remove it from the list"]);
  });

  test("fails on a pending id that is unknown, a SHOULD, or listed twice", () => {
    const r = trace([req("REQ-001"), req("REQ-002", "SHOULD")], new Map(), ["REQ-001", "REQ-001", "REQ-002", "REQ-404"]);
    expect(r.errors).toEqual([
      "REQ-001: listed twice as pending",
      "REQ-002: pending but is a SHOULD, not a MUST",
      "REQ-404: pending but not in the spec",
    ]);
  });

  test("fails on a tag for an id not in the spec and on an id used twice", () => {
    const r = trace([req("REQ-001"), req("REQ-001")], new Map([["REQ-001", 1], ["REQ-777", 1]]), []);
    expect(r.errors).toEqual(["REQ-001: id used twice in the spec", "REQ-777: tagged in a test but not in the spec"]);
  });
});

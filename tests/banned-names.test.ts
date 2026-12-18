// Banned names (spec REQ-186, REQ-189).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatProblem } from "../scripts/lint-content";
import { bannedNameProblems, bannedNameScan, parseBanned } from "../scripts/lint-style";

const ROOT = new URL("..", import.meta.url).pathname;
const names = parseBanned(readFileSync(join(ROOT, "content", "banned-names.txt"), "utf8"));
const scan = (text: string, list = names) => bannedNameProblems([{ file: "f.md", text }], list).map(formatProblem);

describe("banned names", () => {
  it("[REQ-186] [REQ-189] content, src and docs contain no banned name", () => {
    expect(bannedNameScan(ROOT).map(formatProblem)).toEqual([]);
  });
  it("[REQ-186] the list names firms, products and people, and is not empty", () => {
    expect(names.length).toBeGreaterThanOrEqual(25);
    for (const n of ["McKinsey", "Deloitte", "Victor Cheng", "Case in Point"]) expect(names).toContain(n);
  });
  it("[REQ-186] fixture: a banned name fails and the report names the file, the line and the name", () => {
    expect(scan("Fine.\nThe client hired McKinsey last year.")).toEqual(['f.md: line 2: contains the banned name "McKinsey"']);
  });
  it("[REQ-186] matching ignores case, needs whole words and reads names with spaces and symbols", () => {
    expect(scan("a case in point")).toEqual(['f.md: line 1: contains the banned name "Case in Point"']);
    expect(scan("Bains and Bainbridge")).toEqual([]);
    expect(scan("the bcg matrix")).toEqual(['f.md: line 1: contains the banned name "BCG"']);
    expect(scan("Ernst & Young reported")).toEqual(['f.md: line 1: contains the banned name "Ernst & Young"']);
  });
  it("[REQ-186] a missing list fails the scan", () => {
    expect(bannedNameScan(join(ROOT, "tests", "fixtures")).map(formatProblem)).toEqual(["content/banned-names.txt: (file): the banned-names list is missing"]);
  });
  it("[REQ-186] comment and blank lines in the list are ignored", () => {
    expect(parseBanned("# note\n\nAcme\n  Beta  \n")).toEqual(["Acme", "Beta"]);
  });
});

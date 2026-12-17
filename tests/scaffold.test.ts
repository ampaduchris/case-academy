import { describe, expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";

describe("scaffold", () => {
  test("the entry module exists", () => {
    expect(existsSync("src/main.tsx")).toBe(true);
  });
  test("README carries the disclosure line", () => {
    expect(readFileSync("README.md", "utf8")).toContain(
      "Built by directing Claude Code. No hand-written code.",
    );
  });
});

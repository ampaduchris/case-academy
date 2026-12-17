import { describe, expect, it } from "vitest";
import { exportFilename, exportState } from "../src/plan/portable";
import type { State } from "../src/ui/store";
import { emptyState } from "../src/ui/store";

describe("export", () => {
  it("[REQ-139] the model key never appears in the export", () => {
    const canary = "sk-CANARY-0000-do-not-export";
    const s = { ...emptyState(), settings: { model: "m", modelKey: canary, apiKey: canary, nested: { key: canary } } } as unknown as State;
    const text = exportState(s);
    expect(text).not.toContain(canary);
    expect(() => JSON.parse(text)).not.toThrow();
  });
  it("[REQ-139] the file is named case-academy-export-YYYY-MM-DD.json", () => {
    expect(exportFilename(new Date(Date.UTC(2026, 11, 7, 12)))).toBe("case-academy-export-2026-12-07.json");
  });
  it("[REQ-139] the export holds the whole state", () => {
    const s = { ...emptyState(), updatedAt: 5, attempts: [{ id: "x", itemId: "c-1", type: "case", at: 5 }] };
    expect(JSON.parse(exportState(s))).toMatchObject({ schema: 1, updatedAt: 5, attempts: [{ id: "x" }] });
  });
});

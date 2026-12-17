import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBaseline } from "../scripts/baseline";

const DOCS = join(new URL("..", import.meta.url).pathname, "docs");

describe("calibration baseline", () => {
  if (process.env.WRITE_BASELINE) {
    const day = process.env.WRITE_BASELINE === "1" ? new Date().toISOString().slice(0, 10) : process.env.WRITE_BASELINE;
    writeFileSync(join(DOCS, `calibration-baseline-${day}.json`), JSON.stringify(buildBaseline(), null, 1) + "\n");
  }
  const files = readdirSync(DOCS).filter((f) => /^calibration-baseline-\d{4}-\d{2}-\d{2}\.json$/.test(f));
  it("[REQ-104] one dated baseline file is committed", () => {
    expect(files).toHaveLength(1);
  });
  it("[REQ-104] regenerating the baseline gives the committed file content", () => {
    const committed = JSON.parse(readFileSync(join(DOCS, files[0]!), "utf8"));
    expect(buildBaseline()).toEqual(committed);
  });
  it("[REQ-104] it records every cell's band, score, rule id and caps, and whether the hold-out set was seen", () => {
    const b = buildBaseline();
    expect(b.cells.length).toBeGreaterThanOrEqual(30 * 6);
    for (const c of b.cells) {
      expect(c).toHaveProperty("band");
      expect(c).toHaveProperty("score");
      expect(c).toHaveProperty("rule");
      expect(c).toHaveProperty("caps");
    }
    expect(typeof b.holdoutSeen).toBe("boolean");
  });
});

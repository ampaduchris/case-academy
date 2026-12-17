import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { groupPractice, type ContentItem } from "../src/engine/practice";

const CONTENT = new URL("../content/", import.meta.url).pathname;
function load(dir: string): ContentItem[] {
  return readdirSync(join(CONTENT, dir))
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(CONTENT, dir, f), "utf8")) as ContentItem);
}
const all = [...load("cases"), ...load("estimations"), ...load("charts"), ...load("audio"), ...load("maths")];

describe("practice list", () => {
  it("[REQ-010] lists every case, estimation, chart set and audio episode, grouped by type, with title and count", () => {
    const groups = groupPractice(all, {});
    expect(groups.map((g) => g.type)).toEqual(["case", "estimation", "chart", "audio"]);
    for (const g of groups) {
      const expected = all.filter((i) => i.type === g.type);
      expect(g.items.map((i) => i.id)).toEqual(expected.map((i) => i.id));
      for (const row of g.items) {
        expect(row.title.length).toBeGreaterThan(0);
        expect(row.attempts).toBe(0);
      }
    }
  });
  it("[REQ-010] other content types are not listed", () => {
    const ids = groupPractice(all, {}).flatMap((g) => g.items.map((i) => i.id));
    expect(ids.some((id) => id.startsWith("mf-"))).toBe(false);
  });
  it("[REQ-010] the attempt count comes from stored state", () => {
    const groups = groupPractice(all, { "c-bike-courier": 3, "ch-clinic-waiting": 1 });
    const rows = groups.flatMap((g) => g.items);
    expect(rows.find((r) => r.id === "c-bike-courier")?.attempts).toBe(3);
    expect(rows.find((r) => r.id === "ch-clinic-waiting")?.attempts).toBe(1);
    expect(rows.find((r) => r.id === "e-town-bread")?.attempts).toBe(0);
  });
});

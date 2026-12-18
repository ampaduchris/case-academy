import { describe, expect, it } from "vitest";
import { Rubric } from "../src/ui/Rubric";
import { Sources } from "../src/ui/Sources";
import { routeOf, ROUTES } from "../src/ui/App";
import { CAP_TABLE, RULE_TABLE } from "../src/scorer/rules";
import { SIGNALS } from "../src/scorer/signals";
import { LEXICON } from "../src/scorer/lexicon";
import { LIMITS } from "../src/scorer/limits";
import { DIMENSIONS } from "../src/scorer/types";
import { RUBRIC } from "../src/review/rubric";
import { SOURCES } from "../src/ui/sources-data";
import { walk } from "./review-helpers";

const page = () => walk(Rubric()).text.join("\n");

describe("rubric page", () => {
  it("[REQ-002] every rule id, cap id and signal name in the scorer's tables appears in the page", () => {
    const t = page();
    const ids = DIMENSIONS.flatMap((d) => RULE_TABLE[d].map((r) => r.id));
    expect(ids.length).toBeGreaterThan(40);
    for (const id of ids) expect(t, id).toContain(id);
    expect(CAP_TABLE.length).toBe(8);
    for (const c of CAP_TABLE) { expect(t).toContain(c.id); expect(t).toContain(c.rule); }
    for (const s of SIGNALS) expect(t, s).toContain(s);
  });
  it("[REQ-002] every dimension descriptor, rule condition, detector pattern and limit appears in the page", () => {
    const t = page();
    for (const d of DIMENSIONS) for (const k of ["one", "three", "five"] as const) expect(t).toContain(RUBRIC[d][k]);
    for (const d of DIMENSIONS) for (const r of RULE_TABLE[d]) for (const c of r.conditions) expect(t, c.id).toContain(c.text);
    for (const v of Object.values(LEXICON)) for (const p of Array.isArray(v) ? v : [v]) expect(t).toContain(String(p));
    for (const l of LIMITS) { expect(t).toContain(l.id); expect(t).toContain(l.meaning); }
    expect(LIMITS.map((l) => l.id)).toEqual(["LIM-1", "LIM-2", "LIM-3", "LIM-4", "LIM-5", "LIM-6", "LIM-7", "LIM-8"]);
  });
  it("[REQ-002] no rule, condition, cap, limit or descriptor is blank", () => {
    const texts = [
      ...DIMENSIONS.flatMap((d) => RULE_TABLE[d].flatMap((r) => [r.text, ...r.conditions.flatMap((c) => [c.id, c.text])])),
      ...CAP_TABLE.flatMap((c) => [c.name, c.rule]),
      ...LIMITS.flatMap((l) => [l.limit, l.meaning]),
    ];
    expect(texts.filter((t) => t.trim().length < 3)).toEqual([]);
  });
  it("[REQ-002] the page sets no markup and has a heading", () => {
    const r = walk(Rubric());
    expect(r.props).not.toContain("dangerouslySetInnerHTML");
    expect(page()).toContain("Rubric");
  });
});

describe("sources page and routes", () => {
  it("[REQ-001] the sources page lists every anchor of SOURCES.md", () => {
    expect(SOURCES.anchors.length).toBeGreaterThan(5);
    const t = walk(Sources()).text.join("\n");
    for (const a of SOURCES.anchors) expect(t).toContain(a.id);
    expect(t).toContain("Sources");
  });
  it("[REQ-001] six routes; an unknown fragment is Practice", () => {
    expect(ROUTES).toEqual(["practice", "interview", "plan", "rubric", "sources", "settings"]);
    for (const r of ROUTES) expect(routeOf(`#/${r}`)).toBe(r);
    expect(routeOf("#/rubric/x")).toBe("rubric");
    for (const h of ["#/nope", "", "#", "#/", "#/rubrics", "#/practice/c-x"]) expect(routeOf(h)).toBe(h === "#/practice/c-x" ? "practice" : "practice");
  });
});

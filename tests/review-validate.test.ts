import { describe, expect, it } from "vitest";
import { parseReview } from "../src/review/validate";
import type { Dimension } from "../src/scorer/types";

const EST: Dimension[] = ["ask", "build", "compute", "check", "conclude", "presence"];
const good = () => ({
  main_weakness: { dimension: "ask", t: 8, quote: "q", why: "w" },
  comments: { ask: "a", build: "b" },
  fixes: ["one", "two", "three"],
});
const withChange = (f: (o: ReturnType<typeof good>) => void): string => { const o = good(); f(o); return JSON.stringify(o); };

describe("review validation", () => {
  it("[REQ-160] ten replies: accepts four valid forms and rejects six invalid ones, each for its own reason", () => {
    const ok = [
      JSON.stringify(good()),
      "```json\n" + JSON.stringify(good()) + "\n```",
      "```\n" + JSON.stringify(good(), null, 2) + "\n```",
      withChange((o) => { o.comments = {} as never; }),
    ];
    for (const r of ok) expect(parseReview(r, EST).ok).toBe(true);
    const bad: [string, string][] = [
      ["{not json", "not valid JSON"],
      [withChange((o) => { o.main_weakness.dimension = "insight"; }), "not active"],
      [withChange((o) => { o.main_weakness.dimension = "charm"; }), "nine ids"],
      [withChange((o) => { o.fixes = ["one", "two"] as never; }), "exactly three"],
      [withChange((o) => { o.fixes = ["one", " ", "three"]; }), "non-empty"],
      [withChange((o) => { (o.main_weakness as { t: unknown }).t = 8.5; }), "integer"],
    ];
    for (const [r, why] of bad) {
      const p = parseReview(r, EST);
      expect(p.ok).toBe(false);
      expect(!p.ok && p.reason).toContain(why);
    }
  });
  it("[REQ-160] text around a fence, two fences, or prose before the object are rejected", () => {
    const j = JSON.stringify(good());
    expect(parseReview("Here is the review:\n" + j, EST).ok).toBe(false);
    expect(parseReview("```json\n" + j + "\n```\nThanks", EST).ok).toBe(false);
    expect(parseReview("```json\n" + j + "\n```\n```json\n" + j + "\n```", EST).ok).toBe(false);
  });
  it("[REQ-160] a comment for an inactive dimension is rejected", () => {
    expect(parseReview(withChange((o) => { (o.comments as Record<string, string>)["insight"] = "x"; }), EST).ok).toBe(false);
  });
});

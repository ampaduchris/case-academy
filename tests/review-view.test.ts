import { describe, expect, it } from "vitest";
import { ReviewView } from "../src/ui/ReviewPanel";
import { HEADING, QUOTE_MISSING, disagreement, quoteFound } from "../src/review/view";
import type { Review } from "../src/review/validate";
import { input, walk } from "./review-helpers";

const MARKUP = '<img src=x onerror="alert(1)"> & <script>1</script>';
const review = (over: Partial<Review["main_weakness"]> = {}): Review => ({
  main_weakness: { dimension: "ask", t: 10, quote: "What is the objective", why: MARKUP, ...over },
  comments: { ask: MARKUP, build: MARKUP },
  fixes: [MARKUP, MARKUP, MARKUP],
});

describe("review view", () => {
  it("[REQ-161] the review sits under its heading, names provider and model, and leaves the rule scores alone", () => {
    const i = input();
    const before = JSON.stringify(i.card);
    const t = walk(ReviewView({ review: review(), provider: "anthropic", model: "model-x", attempt: i.attempt, card: i.card })).text.join("\n");
    expect(HEADING).toBe("Model review (advice, not a score)");
    expect(t).toContain(HEADING);
    expect(t).toContain("Anthropic");
    expect(t).toContain("model-x");
    expect(JSON.stringify(i.card)).toBe(before);
  });
  it("[REQ-162] markup in every field is a text child; no markup API is used", () => {
    const i = input();
    const r = walk(ReviewView({ review: review({ quote: MARKUP }), provider: "gemini", model: "m", attempt: i.attempt, card: i.card }));
    expect(r.props).not.toContain("dangerouslySetInnerHTML");
    expect(r.text.filter((x) => x.includes("<img src=x")).length).toBeGreaterThanOrEqual(6);
  });
  it("[REQ-163] a quote is shown as a quote only when a candidate turn holds it", () => {
    const i = input();
    expect(quoteFound("What is the objective", i.attempt)).toBe(true);
    expect(quoteFound("Profit.", i.attempt)).toBe(false); // an interviewer turn
    expect(quoteFound("never said", i.attempt)).toBe(false);
    expect(quoteFound("", i.attempt)).toBe(false);
    const found = ReviewView({ review: review(), provider: "anthropic", model: "m", attempt: i.attempt, card: i.card });
    expect(walk(found).text.join("\n")).not.toContain(QUOTE_MISSING);
    const missing = ReviewView({ review: review({ quote: "never said" }), provider: "anthropic", model: "m", attempt: i.attempt, card: i.card });
    expect(walk(missing).text.join("\n")).toContain(QUOTE_MISSING);
  });
  it("[REQ-164] a main weakness the rules scored 4 or 5 draws a disagreement note", () => {
    const i = input();
    const card = { ...i.card, scores: { ...i.card.scores, ask: 5, build: 3 } };
    expect(disagreement(review(), card)).toContain("disagree");
    expect(disagreement(review({ dimension: "build" }), card)).toBeNull();
  });
});

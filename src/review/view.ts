// Pure view rules for the review (spec 12.1 REQ-152, 12.2 REQ-163 and REQ-164).
import type { Attempt, Dimension, Scorecard } from "../scorer";
import type { Review } from "./validate";

/** REQ-152: the four statements shown next to the key field. */
export const KEY_NOTICE: readonly string[] = [
  "Where the key is kept: in this page's memory only, so it is gone after a reload, unless you tick the box to remember it on this device.",
  "Where requests go: straight from your browser to the provider you choose. No server of this site sees them.",
  "What is sent: the transcript, the item prompt, the rubric and the rule scores.",
  "Cost: the provider may charge you for each review.",
];

export const NO_KEY_REASON = "A model review needs your own key. Enter one above.";
export const QUOTE_MISSING = "not found in the transcript";
export const HEADING = "Model review (advice, not a score)";

/** REQ-163: a quote counts only when it is a substring of a candidate turn. */
export const quoteFound = (quote: string, attempt: Attempt): boolean =>
  quote !== "" && attempt.turns.some((t) => t.who === "candidate" && t.say.includes(quote));

/** REQ-164: the review's main weakness is a dimension the rules scored 4 or 5. */
export function disagreement(review: Review, card: Scorecard): string | null {
  const dim: Dimension = review.main_weakness.dimension;
  const s = card.scores[dim];
  return s !== null && s !== undefined && s >= 4
    ? `The review names ${dim} as the main weakness, but the rules scored it ${s}. The two disagree.`
    : null;
}

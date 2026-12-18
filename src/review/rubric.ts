// The rubric of spec section 4, as text for the review request (REQ-154). Descriptors at 1, 3 and 5.
import type { Dimension } from "../scorer/types";

export const RUBRIC: Record<Dimension, { name: string; one: string; three: string; five: string }> = {
  ask: {
    name: "Ask",
    one: "No clarifying question; starts computing or structuring at once.",
    three: "One or two generic questions before structuring.",
    five: "Two or three targeted questions that change the analysis (unit, scope, time window, objective, alternatives), a one-line restate, under 60 seconds.",
  },
  build: {
    name: "Build",
    one: "No structure, or numbers before an equation.",
    three: "Sound but textbook buckets, two to four of them.",
    five: "The structure fits the question type; case-specific bullets; an explicit hypothesis; signposted in under 90 seconds; a clear start move.",
  },
  drive: {
    name: "Drive",
    one: "Waits for the interviewer; vague data requests.",
    three: "Proposes next steps sometimes; half the requests are precise.",
    five: "Initiates every transition; precise requests tied to the hypothesis; interim synthesis; manages the clock; closes unprompted.",
  },
  compute: {
    name: "Compute",
    one: "Silent, or wrong without noticing.",
    three: "Aloud and mostly right; units sometimes dropped.",
    five: "Method stated first; aloud with units; deliberate rounding with the bias noted; catches own slips.",
  },
  check: {
    name: "Check",
    one: "None.",
    three: "\"Seems reasonable\" or one internal ratio.",
    five: "An outside anchor or a second method; the gap reconciled or explained; sensitivity named.",
  },
  insight: {
    name: "Insight",
    one: "Reads numbers back.",
    three: "Correct single-point observations.",
    five: "Combines data points; compares with a benchmark; ties to the hypothesis; states the implication and the next question.",
  },
  create: {
    name: "Create",
    one: "Fewer than three ideas, unstructured.",
    three: "Four or five ideas in loose groups.",
    five: "Categories first; seven or eight ideas; at least one non-obvious; each with a reason.",
  },
  conclude: {
    name: "Conclude",
    one: "A number only, or a recap of steps.",
    three: "The answer plus some reasons; no risks or next steps.",
    five: "Answer first; two or three reasons with numbers; risks; next steps; under 60 seconds.",
  },
  presence: {
    name: "Presence",
    one: "Rambling, long silences, no check-ins.",
    three: "Clear but verbose.",
    five: "Concise; calm through pressure events; checks in at section ends; one-sentence recoveries.",
  },
};

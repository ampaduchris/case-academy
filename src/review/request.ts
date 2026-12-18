// Building and sending a review request (spec 12.1, REQ-153 to REQ-156). No logging anywhere in this file.
import { activeDimensions } from "../scorer";
import type { Attempt, Dimension, Scorecard } from "../scorer";
import { RUBRIC } from "./rubric";
import { PROVIDERS, httpRequest, replyText, type ProviderId } from "./providers";
import { parseReview, type Review } from "./validate";

export const TIMEOUT_MS = 60_000;

/** What a review may see (REQ-154): the transcript, the item prompt, the rubric and the rule scorecard. Nothing else. */
export interface ReviewInput {
  attempt: Attempt;
  prompt: string;
  card: Scorecard;
}

export function buildPrompt({ attempt, prompt, card }: ReviewInput): { system: string; user: string } {
  const active = activeDimensions(attempt);
  const rubric = active
    .map((d) => {
      const r = RUBRIC[d];
      return `${d} (${r.name}). 1: ${r.one} 3: ${r.three} 5: ${r.five}`;
    })
    .join("\n");
  const rules = active
    .map((d) => `${d}: ${card.scores[d] ?? "not scored"} (rule ${card.rules[d]?.rule ?? "none"})`)
    .join("\n");
  const transcript = attempt.turns.map((x) => `[t=${x.t}s] ${x.who === "candidate" ? "Candidate" : "Interviewer"}: ${x.say}`).join("\n");
  const system = [
    "You review one practice case interview. Return JSON only, with no text around it, in exactly this shape:",
    '{"main_weakness":{"dimension":"<one id>","t":<integer seconds of the candidate turn>,"quote":"<words copied exactly from a candidate turn>","why":"<one or two sentences>"},"comments":{"<id>":"<one sentence>"},"fixes":["<fix>","<fix>","<fix>"]}',
    `dimension and the keys of comments must be from this list: ${active.join(", ")}.`,
    "fixes holds exactly three non-empty strings. Your review is advice and does not change the rule scores.",
  ].join("\n");
  const user = [
    `Question put to the candidate:\n${prompt}`,
    `Rubric (each dimension is scored 1 to 5):\n${rubric}`,
    `Rule scores (from text rules, for your reference):\n${rules}`,
    `Transcript:\n${transcript}`,
    "Name the candidate's main weakness.",
  ].join("\n\n");
  return { system, user };
}

export type ReviewResult =
  | { ok: true; review: Review; provider: ProviderId; model: string }
  | { ok: false; message: string; status?: number };

export interface SendOptions {
  provider: ProviderId;
  model: string;
  key: string;
  input: ReviewInput;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/** One request, to the chosen provider's origin only. Every failure becomes a plain message (REQ-156). */
export async function requestReview(o: SendOptions): Promise<ReviewResult> {
  const p = PROVIDERS[o.provider];
  const { system, user } = buildPrompt(o.input);
  const req = httpRequest(p, o.model, o.key, system, user);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), o.timeoutMs ?? TIMEOUT_MS);
  let res: Response;
  try {
    res = await (o.fetchFn ?? fetch)(req.url, { ...req.init, signal: ctl.signal });
  } catch (e) {
    const timedOut = ctl.signal.aborted;
    return {
      ok: false,
      message: timedOut ? "The provider did not answer within 60 seconds." : "The request could not be sent. Check the connection and try again.",
    };
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) return { ok: false, status: res.status, message: `The provider answered HTTP ${res.status}.` };
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return { ok: false, status: res.status, message: "The provider's reply was not JSON." };
  }
  const text = replyText(p, body);
  if (text === null) return { ok: false, status: res.status, message: "The provider's reply held no text." };
  const parsed = parseReview(text, activeDimensions(o.input.attempt) as Dimension[]);
  if (!parsed.ok) return { ok: false, status: res.status, message: `The model's reply failed validation: ${parsed.reason}.` };
  return { ok: true, review: parsed.review, provider: o.provider, model: o.model };
}

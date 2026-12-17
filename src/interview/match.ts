// Clarification topics and data on request (spec 7.2). Pure functions of one candidate turn.
import { matchesAny, matchesTerm } from "../scorer/text";

export const VAGUE_LINE = "On what specifically?";
export const NONE_LINE = "I do not have that. What else would help?";

export interface Topic { id: string; terms: string[]; answer: string }
export interface DataItem { id: string; keywords: string[]; need?: number; text: string }

const REQUEST_FRAME = /\b(can i|could i|may i|do we|what|how)\b/i;
const VAGUE_NOUN = /\b(data|information|numbers|figures)\b/i;

export const isRequest = (say: string): boolean => say.includes("?") || REQUEST_FRAME.test(say);

/** REQ-030: a turn with a question and a match term answers each topic once. */
export function matchTopics(say: string, topics: Topic[], answered: string[]): string[] {
  if (!say.includes("?")) return [];
  return topics.filter((t) => !answered.includes(t.id) && matchesAny(say, t.terms)).map((t) => t.id);
}

export interface DataResult {
  unlock: string[];
  line: string | null;
}

/** REQ-031 to REQ-033 and REQ-038. */
export function requestData(say: string, data: DataItem[], unlocked: string[]): DataResult {
  if (!isRequest(say)) return { unlock: [], line: null };
  const hits = (d: DataItem) => d.keywords.filter((k) => matchesTerm(say, k)).length;
  const anyKeyword = data.some((d) => hits(d) > 0);
  const unlock = data.filter((d) => !unlocked.includes(d.id) && hits(d) >= (d.need ?? 1)).slice(0, 2).map((d) => d.id);
  if (anyKeyword) return { unlock, line: null };
  return { unlock: [], line: VAGUE_NOUN.test(say) ? VAGUE_LINE : NONE_LINE };
}

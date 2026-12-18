// Text helpers: normalisation, sentences, term matching, filler words.

/** Straight apostrophes and quotes, one space between words, no outer white space. Case is kept. */
export function normalise(s: string): string {
  return s
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

const FILLER_WORDS = /\b(?:um+|uh+|erm?|you know|i mean|basically)\b/gi;

/** Lower case, normalised, with spoken fillers removed so that detectors read the content. */
export function clean(s: string): string {
  return normalise(s)
    .toLowerCase()
    .replace(FILLER_WORDS, " ")
    .replace(/\blike,/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,(?:\s*,)+/g, ",")
    .replace(/^,\s*/, "")
    .replace(/([.!?])\s*,\s*/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface Sent {
  /** The sentence as written, trimmed. A substring of the turn. */
  orig: string;
  /** Cleaned for detection. */
  norm: string;
}

/** Split at a full stop, question mark or exclamation mark followed by white space, or at a line break. */
export function sentences(say: string): Sent[] {
  const out: Sent[] = [];
  let start = 0;
  const push = (end: number) => {
    const raw = say.slice(start, end);
    const orig = raw.trim();
    if (orig) out.push({ orig, norm: clean(orig) });
    start = end;
  };
  for (let i = 0; i < say.length; i++) {
    const c = say[i]!;
    if (c === "\n") {
      push(i + 1);
    } else if ((c === "." || c === "!" || c === "?") && (i + 1 === say.length || /\s/.test(say[i + 1]!))) {
      let j = i;
      while (j + 1 < say.length && /[.!?]/.test(say[j + 1]!)) j++;
      push(j + 1);
      i = j;
    }
  }
  push(say.length);
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cache = new Map<string, RegExp>();

/** Whole-word, case-insensitive match; a trailing `*` matches any word that starts with the stem. */
export function termRegex(term: string): RegExp {
  const hit = cache.get(term);
  if (hit) return hit;
  const t = normalise(term).toLowerCase();
  const stem = t.endsWith("*");
  const body = esc(stem ? t.slice(0, -1) : t).replace(/ /g, "\\s+");
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${body}${stem ? "[\\p{L}\\p{N}]*" : "(?![\\p{L}\\p{N}])"}`, "iu");
  cache.set(term, re);
  return re;
}

export const matchesTerm = (text: string, term: string): boolean => termRegex(term).test(normalise(text).toLowerCase());
export const matchesAny = (text: string, terms: string[]): boolean => terms.some((t) => matchesTerm(text, t));

export function wordCount(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}

const FILLER_COUNT = /(?<![\p{L}\p{N}])(?:um+|uh+|erm?|you know|basically|i mean)(?![\p{L}\p{N}])/giu;

/** Spoken filler words in one turn. */
export function countFillers(s: string): number {
  return (normalise(s).toLowerCase().match(FILLER_COUNT) ?? []).length;
}

/**
 * Clarification topics matched by one sentence. When match terms of two topics overlap in the text,
 * the longer term wins: "by when" (objective) takes the word "when" away from the time topic.
 */
export function topicMatches(sentence: string, topics: { id: string; terms: string[] }[]): string[] {
  const text = normalise(sentence).toLowerCase();
  const hits: { id: string; start: number; end: number }[] = [];
  for (const t of topics) {
    for (const term of t.terms) {
      const re = new RegExp(termRegex(term).source, "giu");
      for (const m of text.matchAll(re)) hits.push({ id: t.id, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
    }
  }
  const kept = hits.filter((h) => !hits.some((o) => o.id !== h.id && o.start <= h.start && o.end >= h.end && o.end - o.start > h.end - h.start));
  return [...new Set(kept.map((h) => h.id))];
}

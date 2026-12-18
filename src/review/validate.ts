// Reply validation (spec 12.2, REQ-160).
import { DIMENSIONS, type Dimension } from "../scorer/types";

export interface Review {
  main_weakness: { dimension: Dimension; t: number; quote: string; why: string };
  comments: Partial<Record<Dimension, string>>;
  fixes: [string, string, string];
}

export type Parsed = { ok: true; review: Review } | { ok: false; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const FENCE = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i;

/** One surrounding json code fence is allowed and nothing else around the object. */
export function stripFence(text: string): string {
  const t = text.trim();
  const m = FENCE.exec(t);
  return m ? m[1]!.trim() : t;
}

export function parseReview(text: string, active: readonly Dimension[]): Parsed {
  let v: unknown;
  try {
    v = JSON.parse(stripFence(text));
  } catch {
    return { ok: false, reason: "the reply is not valid JSON" };
  }
  if (!isObj(v)) return { ok: false, reason: "the reply is not an object" };
  const w = v["main_weakness"];
  if (!isObj(w)) return { ok: false, reason: "main_weakness is missing" };
  const dim = w["dimension"];
  if (!isStr(dim) || !(DIMENSIONS as readonly string[]).includes(dim)) return { ok: false, reason: "the dimension is not one of the nine ids" };
  if (!active.includes(dim as Dimension)) return { ok: false, reason: `the dimension ${dim} is not active in this attempt` };
  const t = w["t"];
  if (typeof t !== "number" || !Number.isInteger(t)) return { ok: false, reason: "t is not an integer" };
  if (!isStr(w["quote"]) || !isStr(w["why"])) return { ok: false, reason: "quote and why must be text" };
  const c = v["comments"];
  if (!isObj(c)) return { ok: false, reason: "comments is missing" };
  const comments: Partial<Record<Dimension, string>> = {};
  for (const [k, x] of Object.entries(c)) {
    if (!active.includes(k as Dimension)) return { ok: false, reason: `a comment names ${k}, which is not active in this attempt` };
    if (!isStr(x)) return { ok: false, reason: `the comment for ${k} is not text` };
    comments[k as Dimension] = x;
  }
  const f = v["fixes"];
  if (!Array.isArray(f) || f.length !== 3) return { ok: false, reason: "fixes must hold exactly three items" };
  if (!f.every((x) => isStr(x) && x.trim() !== "")) return { ok: false, reason: "every fix must be non-empty text" };
  return {
    ok: true,
    review: {
      main_weakness: { dimension: dim as Dimension, t, quote: w["quote"], why: w["why"] },
      comments,
      fixes: [f[0] as string, f[1] as string, f[2] as string],
    },
  };
}

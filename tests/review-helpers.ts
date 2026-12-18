// Shared builders for the model review tests. Test code only.
import { score } from "../src/scorer";
import type { ReviewInput } from "../src/review/request";
import { att, C, I } from "./helpers";

export const CANARY = "sk-CANARY-7731-review-key";

/** A business attempt, so that all eight dimensions are active. */
export function input(): ReviewInput {
  const { attempt, item } = att(
    [C(10, "What is the objective, and which area?"), I(20, "Profit."), C(30, "Here is the equation: revenue minus cost. My hypothesis is that it pays.")],
    { kind: "business", flags: { brainstorm: false, gaveUp: false } },
  );
  return { attempt, prompt: item.prompt, card: score(attempt, item) };
}

export const validReply = (dimension = "ask", quote = "What is the objective"): string =>
  JSON.stringify({
    main_weakness: { dimension, t: 10, quote, why: "Because." },
    comments: { ask: "Fine." },
    fixes: ["One.", "Two.", "Three."],
  });

export const anthropicBody = (text: string): string => JSON.stringify({ content: [{ type: "text", text }] });

export interface Seen { url: string; init: RequestInit }
export function stubFetch(status: number, body: string, seen: Seen[] = []): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), init: init ?? {} });
    return new Response(body, { status });
  }) as typeof fetch;
}

/** Walks a Preact vnode tree and collects every string child and every prop name. */
export function walk(node: unknown, out: { text: string[]; props: string[] } = { text: [], props: [] }): { text: string[]; props: string[] } {
  if (node === null || node === undefined || typeof node === "boolean") return out;
  if (typeof node === "string" || typeof node === "number") { out.text.push(String(node)); return out; }
  if (Array.isArray(node)) { node.forEach((n) => walk(n, out)); return out; }
  const v = node as { props?: Record<string, unknown> };
  if (v.props) {
    for (const [k, x] of Object.entries(v.props)) {
      if (k === "children") walk(x, out);
      else out.props.push(k);
    }
  }
  return out;
}

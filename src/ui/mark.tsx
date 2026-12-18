// The marked transcript (DESIGN.md 4.3). Each evidence quote is found in the turn at its time and wrapped in a mark.
import type { ComponentChildren } from "preact";
import type { Attempt, Dimension, Scorecard } from "../scorer";
import { DIMENSIONS } from "../scorer/types";

export const DIM_NAMES: Record<string, string> = {
  ask: "Ask", build: "Build", drive: "Drive", compute: "Compute", check: "Check",
  insight: "Insight", create: "Create", conclude: "Conclude", presence: "Presence",
};

const WORD = /[\p{L}\p{N}'’-]/u;

/** The span of a quote inside a turn. The text may have curly quotes and different spacing from the stored quote. */
function find(text: string, quote: string): [number, number] | null {
  const q = quote.trim();
  if (q === "") return null;
  const pattern = q
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['’]/g, "['’]"))
    .join("\\s+");
  const m = new RegExp(pattern, "i").exec(text);
  if (!m) return null;
  let end = m.index + m[0].length;
  // A quote cut at 160 characters can end inside a word. The mark runs to the end of that word.
  if (WORD.test(text[end - 1] ?? "")) while (end < text.length && WORD.test(text[end]!)) end++;
  return [m.index, end];
}

export interface Hit { dim: Dimension; at: [number, number] }

/** Spans of one turn, with overlaps split at their edges so that no words appear twice. */
export function segments(text: string, hits: Hit[]): { text: string; dims: Dimension[] }[] {
  const cuts = new Set<number>([0, text.length]);
  for (const h of hits) { cuts.add(h.at[0]); cuts.add(h.at[1]); }
  const sorted = [...cuts].sort((a, b) => a - b);
  const out: { text: string; dims: Dimension[] }[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    const dims = DIMENSIONS.filter((d) => hits.some((h) => h.dim === d && h.at[0] <= a && h.at[1] >= b));
    out.push({ text: text.slice(a, b), dims });
  }
  return out;
}

export function turnHits(card: Scorecard, t: number, text: string): Hit[] {
  const hits: Hit[] = [];
  for (const dim of DIMENSIONS) {
    for (const ev of card.rules[dim]?.evidence ?? []) {
      if (ev.t !== t) continue;
      const at = find(text, ev.quote);
      if (at) hits.push({ dim, at });
    }
  }
  return hits;
}

export const eventName = (type: string) => { const t = type.replace(/-/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };
export const mm = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export interface MarkedProps {
  attempt: Attempt;
  card: Scorecard;
  /** A practice case has no real times: its first column shows the stage name. */
  stages: boolean;
  /** The dimension the candidate selected, if any. Only its marks and rule ids stay lit. */
  only?: Dimension | null;
}

export function MarkedTranscript({ attempt, card, stages, only = null }: MarkedProps) {
  const events = card.events.length > 0 ? card.events : attempt.events;
  return (
    <ol class="transcript">
      {attempt.turns.map((turn, i) => {
        const you = turn.who === "candidate";
        const hits = you ? turnHits(card, turn.t, turn.say) : [];
        const dims = DIMENSIONS.filter((d) => hits.some((h) => h.dim === d));
        const event = !you ? events.find((e) => e.t === turn.t) : undefined;
        const body: ComponentChildren = hits.length === 0
          ? turn.say
          : segments(turn.say, hits).map((s, j) =>
              s.dims.length === 0 ? s.text : <mark key={j} class={only && s.dims.includes(only) ? "on" : undefined} data-dims={s.dims.join(" ")}>{s.text}</mark>,
            );
        return (
          <li key={i} class={you ? "turn you" : "turn"}>
            <div class="who">
              <strong>{stages && turn.stage ? turn.stage : you ? "You" : "Interviewer"}</strong>
              {stages ? null : <time>{mm(turn.t)}</time>}
            </div>
            <div class="say">
              <p>{body}</p>
              {event ? <p class={`small ${event.recovery === "recovered" ? "good" : "flag"}`}>{eventName(event.type)}: {event.recovery}</p> : null}
            </div>
            {dims.length > 0 ? (
              <ul class="tags">
                {dims.map((d) => (
                  <li key={d} class={only === d ? "on" : undefined} data-dim={d}>{card.rules[d]?.rule}</li>
                ))}
              </ul>
            ) : <span />}
          </li>
        );
      })}
    </ol>
  );
}

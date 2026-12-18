import type { Attempt, Scorecard } from "../scorer";
import { ReviewPanel } from "./ReviewPanel";

const DIM_NAMES: Record<string, string> = {
  ask: "Ask", build: "Build", drive: "Drive", compute: "Compute", check: "Check",
  insight: "Insight", create: "Create", conclude: "Conclude", presence: "Presence",
};

export function ScorecardView({ card, events, backHref = "#/practice", review }: { card: Scorecard; backHref?: string; review?: { attempt: Attempt; prompt: string }; events?: { type: string; t: number; recovery: string }[] }) {
  const live = Object.entries(card.scores).filter(([, v]) => v !== null);
  return (
    <section>
      <h2>Scorecard</h2>
      <p>
        This is an estimate from text rules. Read <a href="#/rubric">the public rubric</a> for what each rule checks.
      </p>
      {card.skipped.length > 0 ? <p data-testid="skipped">Skipped: {card.skipped.join(", ")}</p> : null}
      <ul>
        {live.map(([dim, value]) => {
          const rule = card.rules[dim as keyof typeof card.rules];
          return (
            <li key={dim} data-testid="score-row">
              <strong data-testid="dim">{DIM_NAMES[dim]}</strong>: <span data-testid="score">{value}</span>, rule{" "}
              <code data-testid="rule-id">{rule?.rule}</code>
              {rule && rule.caps.length > 0 ? <span> (caps: {rule.caps.join(", ")})</span> : null}
              {rule?.note ? <span> ({rule.note})</span> : null}
            </li>
          );
        })}
      </ul>
      {events && events.length > 0 ? (
        <section>
          <h3>Pressure events</h3>
          <ul data-testid="events">
            {events.map((e) => (
              <li key={`${e.type}${e.t}`}>{e.type}: {e.recovery}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <h3>Three fixes</h3>
      <ol>
        {card.fixes.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ol>
      {review ? <ReviewPanel input={{ attempt: review.attempt, prompt: review.prompt, card }} /> : null}
      <p><a href={backHref}>Back to the list</a></p>
    </section>
  );
}


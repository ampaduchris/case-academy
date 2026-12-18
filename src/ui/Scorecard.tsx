// The scorecard (DESIGN.md 4.3, 4.4, 5.1): the candidate's transcript with the words each rule matched marked,
// one row per dimension with its rule text, the notes, the pressure events and three fixes.
import { useEffect, useState } from "preact/hooks";
import type { Attempt, Dimension, Scorecard } from "../scorer";
import { RULE_TABLE } from "../scorer/rules";
import { DIM_NAMES, MarkedTranscript, eventName } from "./mark";
import { ReviewPanel } from "./ReviewPanel";
import { focusHeading } from "./Live";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = (s: string) => `${cap(s)}${/[.!?]$/.test(s) ? "" : "."}`;

export function ScorecardView({
  card, attempt, events, kicker, title, detail, backHref = "#/practice", backLabel = "Back to the list", stages = false, review,
}: {
  card: Scorecard;
  attempt?: Attempt;
  kicker: string;
  title: string;
  /** The line under the heading, for example the style, seed and time used. */
  detail?: string;
  backHref?: string;
  backLabel?: string;
  /** A practice case has no real times: the first column shows the stage. */
  stages?: boolean;
  review?: { attempt: Attempt; prompt: string };
  events?: { type: string; t: number; recovery: string }[];
}) {
  const [only, setOnly] = useState<Dimension | null>(null);
  // REQ-195: the scorecard is a new screen, so focus starts at its heading
  useEffect(() => { focusHeading(); }, []);
  const live = Object.entries(card.scores).filter(([, v]) => v !== null) as [Dimension, number][];
  return (
    <>
      <div class="head">
        <h1 class="kicker">{kicker}</h1>
        <h2 class="title">{title}</h2>
        <p>
          This is an estimate from text rules. Read <a href="#/rubric">the public rubric</a> for what each rule checks.
        </p>
        {detail ? <p class="small">{detail}</p> : null}
        <p class="small"><a href={backHref}>{backLabel}</a></p>
      </div>
      <h2 class="vh">Scorecard</h2>
      <div class={`split${only ? " only" : ""}`} id="scorecard">
        <div class="side stack-l">
          <section class="stack">
            <h3>Scores, 1 to 5</h3>
            {card.skipped.length > 0 ? <p class="flag" data-testid="skipped">Skipped: {card.skipped.join(", ")}</p> : null}
            <p class="small quiet">Select a dimension to see only its marks.</p>
            <ol class="scores">
              {live.map(([dim, value]) => {
                const rule = card.rules[dim];
                const text = RULE_TABLE[dim].find((r) => r.id === rule?.rule)?.text;
                const has = (rule?.evidence.length ?? 0) > 0;
                return (
                  <li key={dim} data-testid="score-row">
                    {has ? (
                      <button type="button" class="dim" aria-pressed={only === dim} data-testid="dim" onClick={() => setOnly(only === dim ? null : dim)}>{DIM_NAMES[dim]}</button>
                    ) : (
                      <span class="dim" data-testid="dim">{DIM_NAMES[dim]}</span>
                    )}
                    <span class="val" data-testid="score">{value}</span>
                    <p class="why">
                      <code data-testid="rule-id">{rule?.rule}</code> {text ? sentence(text) : ""}
                      {rule && rule.caps.length > 0 ? ` Capped by ${rule.caps.join(", ")}.` : ""}
                      {rule?.note ? ` ${sentence(rule.note)}` : ""}
                      {has || /no evidence found/i.test(rule?.note ?? "") ? "" : " No evidence found."}
                    </p>
                  </li>
                );
              })}
            </ol>
            {card.notes.map((n) => (
              <p class="small quiet" key={n}>{sentence(n)}</p>
            ))}
          </section>
          {events && events.length > 0 ? (
            <section class="stack">
              <h3>Pressure events</h3>
              <ul class="rows" data-testid="events">
                {events.map((e) => (
                  <li key={`${e.type}${e.t}`}>
                    <span>{eventName(e.type)}</span>
                    <span class={e.recovery === "recovered" ? "good" : "flag"}>{cap(e.recovery)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section class="stack">
            <h3>Three fixes</h3>
            <ol class="steps">
              {card.fixes.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ol>
          </section>
        </div>
        <div class="work stack-l">
          {attempt ? (
            <section class="stack">
              <h3>Your transcript, marked</h3>
              <p class="small quiet">Highlighted words are the ones a rule matched. The rule ids stand in the margin.</p>
              <MarkedTranscript attempt={attempt} card={card} stages={stages} only={only} />
            </section>
          ) : null}
          {review ? <ReviewPanel input={{ attempt: review.attempt, prompt: review.prompt, card }} /> : null}
        </div>
      </div>
    </>
  );
}

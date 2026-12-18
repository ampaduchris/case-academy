// Public rubric (spec REQ-002). Styled to DESIGN.md by session 3.9f. Every table is read from the data the scorer reads.
import type { ComponentChildren } from "preact";
import { RUBRIC } from "../review/rubric";
import { LEXICON, LEXICON_VERSION, PARAMS } from "../scorer/lexicon";
import { LIMITS } from "../scorer/limits";
import { CAP_TABLE, EVIDENCE_SIGNALS, RULE_TABLE } from "../scorer/rules";
import { SIGNALS } from "../scorer/signals";
import { DIMENSIONS } from "../scorer/types";

const patterns = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : [String(v)]);

const Scroll = ({ label, children }: { label: string; children: ComponentChildren }) => (
  <div class="scroll" tabIndex={0} role="region" aria-label={label}>{children}</div>
);

export function Rubric() {
  const signalUse = (s: string) => DIMENSIONS.filter((d) => (EVIDENCE_SIGNALS[d] as string[]).includes(s)).map((d) => RUBRIC[d].name).join(", ");
  return (
    <>
      <div class="head">
        <h1 tabIndex={-1}>Rubric</h1>
        <p>This is an estimate from text rules. Every table below is read from the data the scorer uses.</p>
      </div>
      <div class="stack-l">
        <section class="stack">
          <h2>Dimensions</h2>
          <Scroll label="Dimensions">
            <table class="wide">
              <thead><tr><th scope="col">Dimension</th><th scope="col">Scores 1</th><th scope="col">Scores 3</th><th scope="col">Scores 5</th></tr></thead>
              <tbody>
                {DIMENSIONS.map((d) => (
                  <tr key={d}><th scope="row">{RUBRIC[d].name}</th><td>{RUBRIC[d].one}</td><td>{RUBRIC[d].three}</td><td>{RUBRIC[d].five}</td></tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        </section>
        <section class="stack-l">
          <h2>Rule tables</h2>
          {DIMENSIONS.map((d) => (
            <section class="stack" key={d}>
              <h3>{RUBRIC[d].name}</h3>
              <Scroll label={`${RUBRIC[d].name} rules`}>
                <table class="wide">
                  <thead><tr><th scope="col">Rule</th><th scope="col">Score</th><th scope="col">Holds when</th><th scope="col">Conditions</th></tr></thead>
                  <tbody>
                    {RULE_TABLE[d].map((r) => (
                      <tr key={r.id}><th scope="row"><code>{r.id}</code></th><td class="num">{r.score}</td><td>{r.text}</td><td>{r.conditions.length ? r.conditions.map((c) => `${c.id}: ${c.text}`).join("; ") : "none"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </Scroll>
            </section>
          ))}
        </section>
        <section class="stack">
          <h2>Caps</h2>
          <Scroll label="Caps">
            <table class="wide">
              <thead><tr><th scope="col">Cap</th><th scope="col">Name</th><th scope="col">Rule</th></tr></thead>
              <tbody>{CAP_TABLE.map((c) => <tr key={c.id}><th scope="row"><code>{c.id}</code></th><td>{c.name}</td><td>{c.rule}</td></tr>)}</tbody>
            </table>
          </Scroll>
        </section>
        <div class="halves">
          <section class="stack">
            <h2>Signals</h2>
            <ul class="rows">
              {SIGNALS.map((s) => (
                <li key={s}><code>{s}</code>{signalUse(s) ? <span class="small quiet">{signalUse(s)}</span> : <span />}</li>
              ))}
            </ul>
          </section>
          <section class="stack">
            <h2>Detector patterns</h2>
            <p>Lexicon version {LEXICON_VERSION}. Patterns run on lower-case text with spoken fillers removed.</p>
            <div>
              {Object.entries(LEXICON).map(([name, v]) => {
                const list = patterns(v);
                return (
                  <details key={name}>
                    <summary>{name} ({list.length})</summary>
                    <ul>{list.map((p, i) => <li class="anywhere" key={i}><code>{p}</code></li>)}</ul>
                  </details>
                );
              })}
            </div>
            <h3>Tuning parameters</h3>
            <ul class="rows">{Object.entries(PARAMS).map(([k, v]) => <li key={k}><code>{k}</code><span class="num">{String(v)}</span></li>)}</ul>
          </section>
        </div>
        <section class="stack">
          <h2>What is not claimed</h2>
          <Scroll label="Limits">
            <table class="wide">
              <thead><tr><th scope="col">Limit</th><th scope="col">Meaning</th></tr></thead>
              <tbody>{LIMITS.map((l) => <tr key={l.id}><th scope="row">{l.id} {l.limit}</th><td>{l.meaning}</td></tr>)}</tbody>
            </table>
          </Scroll>
        </section>
      </div>
    </>
  );
}

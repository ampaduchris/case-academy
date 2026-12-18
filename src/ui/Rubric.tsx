// Public rubric (spec REQ-002). Unstyled semantic HTML (DEV-018). Every table is read from the data the scorer reads.
import { RUBRIC } from "../review/rubric";
import { LEXICON, LEXICON_VERSION, PARAMS } from "../scorer/lexicon";
import { LIMITS } from "../scorer/limits";
import { CAP_TABLE, EVIDENCE_SIGNALS, RULE_TABLE } from "../scorer/rules";
import { SIGNALS } from "../scorer/signals";
import { DIMENSIONS } from "../scorer/types";

const patterns = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : [String(v)]);

export function Rubric() {
  const signalUse = (s: string) => DIMENSIONS.filter((d) => (EVIDENCE_SIGNALS[d] as string[]).includes(s)).map((d) => RUBRIC[d].name).join(", ");
  return (
    <div>
      <h1 tabIndex={-1}>Rubric</h1>
      <p>This is an estimate from text rules. Every table below is read from the data the scorer uses.</p>
      <section>
        <h2>Dimensions</h2>
        <table>
          <thead><tr><th>Dimension</th><th>Scores 1</th><th>Scores 3</th><th>Scores 5</th></tr></thead>
          <tbody>
            {DIMENSIONS.map((d) => (
              <tr key={d}><th scope="row">{RUBRIC[d].name}</th><td>{RUBRIC[d].one}</td><td>{RUBRIC[d].three}</td><td>{RUBRIC[d].five}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Rule tables</h2>
        {DIMENSIONS.map((d) => (
          <div key={d}>
            <h3>{RUBRIC[d].name}</h3>
            <table>
              <thead><tr><th>Rule</th><th>Score</th><th>Holds when</th><th>Conditions</th></tr></thead>
              <tbody>
                {RULE_TABLE[d].map((r) => (
                  <tr key={r.id}><th scope="row">{r.id}</th><td>{r.score}</td><td>{r.text}</td><td>{r.conditions.length ? r.conditions.map((c) => `${c.id}: ${c.text}`).join("; ") : "none"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </section>
      <section>
        <h2>Caps</h2>
        <table>
          <thead><tr><th>Cap</th><th>Name</th><th>Rule</th></tr></thead>
          <tbody>{CAP_TABLE.map((c) => <tr key={c.id}><th scope="row">{c.id}</th><td>{c.name}</td><td>{c.rule}</td></tr>)}</tbody>
        </table>
      </section>
      <section>
        <h2>Signals</h2>
        <ul>
          {SIGNALS.map((s) => (
            <li key={s}><code>{s}</code>{signalUse(s) ? ` (evidence for ${signalUse(s)})` : ""}</li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Detector patterns</h2>
        <p>Lexicon version {LEXICON_VERSION}. Patterns run on lower-case text with spoken fillers removed.</p>
        {Object.entries(LEXICON).map(([name, v]) => (
          <div key={name}>
            <h3>{name}</h3>
            <ul>{patterns(v).map((p, i) => <li key={i}><code>{p}</code></li>)}</ul>
          </div>
        ))}
        <h3>Tuning parameters</h3>
        <ul>{Object.entries(PARAMS).map(([k, v]) => <li key={k}><code>{k}</code>: {v}</li>)}</ul>
      </section>
      <section>
        <h2>What is not claimed</h2>
        <table>
          <thead><tr><th>Limit</th><th>Meaning</th></tr></thead>
          <tbody>{LIMITS.map((l) => <tr key={l.id}><th scope="row">{l.id} {l.limit}</th><td>{l.meaning}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}

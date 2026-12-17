// Practice mode screens (spec section 6). Unstyled semantic HTML: owner decision 2026-12-17 (GATE 3.4-A).
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { rangeVerdict } from "../maths/estimation";
import { score } from "../scorer";
import type { Scorecard } from "../scorer";
import { STAGES } from "../scorer/types";
import type { Stage } from "../scorer/types";
import {
  DEPTHS,
  buildPracticeAttempt,
  canReveal,
  canShowKey,
  chartScore,
  clock,
  groupPractice,
  toScorerItem,
  type ContentItem,
  type DepthId,
  type StageAnswers,
} from "../engine/practice";
import { CONTENT, findItem } from "./content";
import { addAttempt, attemptCounts } from "./store";

const GROUP_TITLES = { case: "Cases", estimation: "Estimations", chart: "Chart sets", audio: "Audio episodes" } as const;
const DIM_NAMES: Record<string, string> = {
  ask: "Ask", build: "Build", drive: "Drive", compute: "Compute", check: "Check",
  insight: "Insight", create: "Create", conclude: "Conclude", presence: "Presence",
};

function useHashId(): string | null {
  const read = () => {
    const m = /^#\/practice\/([a-z0-9-]+)$/.exec(window.location.hash);
    return m ? m[1]! : null;
  };
  const [id, setId] = useState<string | null>(read);
  useEffect(() => {
    const on = () => setId(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return id;
}

export function App() {
  const id = useHashId();
  const item = id ? findItem(id) : undefined;
  return (
    <main>
      <h1>Practice</h1>
      {item ? <Item key={item.id} item={item} /> : <List />}
    </main>
  );
}

function List() {
  const groups = groupPractice(CONTENT, attemptCounts());
  return (
    <div>
      {groups.map((g) => (
        <section key={g.type}>
          <h2>{GROUP_TITLES[g.type]}</h2>
          <ul>
            {g.items.map((i) => (
              <li key={i.id}>
                <a href={`#/practice/${i.id}`}>{i.title}</a>{" "}
                <span data-testid={`attempts-${i.id}`}>{i.attempts === 1 ? "1 attempt" : `${i.attempts} attempts`}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Item({ item }: { item: ContentItem }) {
  let body: ComponentChildren;
  if (item.type === "case") body = <PracticeCase item={item} />;
  else if (item.type === "estimation") body = <Estimation item={item} />;
  else if (item.type === "chart") body = <ChartSet item={item} />;
  else body = <Audio item={item} />;
  return (
    <article>
      <p><a href="#/practice">All practice items</a></p>
      <h2>{item.title}</h2>
      {body}
    </article>
  );
}

const newId = (item: ContentItem) => `${item.id}-${Date.now().toString(36)}`;

function PracticeCase({ item }: { item: ContentItem }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<StageAnswers>({});
  const [keyShown, setKeyShown] = useState(false);
  const [card, setCard] = useState<Scorecard | null>(null);

  if (card) return <ScorecardView card={card} />;
  const stage = STAGES[step]!;
  const answer = answers[stage] ?? "";
  const last = step === STAGES.length - 1;

  const next = () => {
    if (!last) {
      setStep(step + 1);
      setKeyShown(false);
      return;
    }
    const attempt = buildPracticeAttempt({ id: newId(item), item, answers });
    const scored = score(attempt, toScorerItem(item));
    addAttempt({ id: attempt.id, itemId: item.id, type: "case", at: Date.now(), detail: { scores: scored.scores } });
    setCard(scored);
  };

  return (
    <div>
      <p>{item.prompt}</p>
      <h3>{stage}</h3>
      <p>Stage {step + 1} of {STAGES.length}</p>
      <label>
        {stage} answer
        <br />
        <textarea
          rows={5}
          cols={60}
          value={answer}
          onInput={(e) => setAnswers({ ...answers, [stage]: (e.target as HTMLTextAreaElement).value })}
        />
      </label>
      <p>
        <button type="button" disabled={!canShowKey(answer)} onClick={() => setKeyShown(true)}>Show worked key</button>{" "}
        <button type="button" onClick={next}>{last ? "Finish and score" : "Next stage"}</button>
      </p>
      {keyShown ? <p data-testid="worked-key">{item.key?.[stage]}</p> : null}
    </div>
  );
}

function ScorecardView({ card }: { card: Scorecard }) {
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
      <h3>Three fixes</h3>
      <ol>
        {card.fixes.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ol>
      <p><a href="#/practice">Back to the list</a></p>
    </section>
  );
}

function Estimation({ item }: { item: ContentItem }) {
  const [depth, setDepth] = useState<DepthId | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [answers, setAnswers] = useState<StageAnswers>({});
  const [figure, setFigure] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (!depth || submitted || gaveUp) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [depth, submitted, gaveUp]);

  const choose = (d: DepthId) => {
    setDepth(d);
    setStartedAt(Date.now());
    setNow(Date.now());
  };
  const seconds = depth ? DEPTHS.find((d) => d.id === depth)!.seconds : 0;
  const left = depth ? seconds - Math.floor((now - startedAt) / 1000) : 0;
  const reveal = canReveal({ submitted, gaveUp });
  const reference = item.reference?.expected ?? 0;
  const verdict = submitted ? rangeVerdict(figure, reference, item.tolerance) : null;
  const shownDepth = item.depths?.[depth ?? "full"];

  const finish = (gave: boolean) => {
    const attempt = buildPracticeAttempt({ id: newId(item), item, answers, gaveUp: gave, depth: depth ?? "full" });
    addAttempt({
      id: attempt.id, itemId: item.id, type: "estimation", at: Date.now(),
      detail: { depth, figure: gave ? null : figure, gaveUp: gave },
    });
    if (gave) setGaveUp(true);
    else setSubmitted(true);
  };

  return (
    <div>
      <p>{item.prompt}</p>
      <fieldset disabled={reveal}>
        <legend>Depth</legend>
        {DEPTHS.map((d) => (
          <label key={d.id}>
            <input type="radio" name="depth" checked={depth === d.id} onChange={() => choose(d.id)} /> {d.label}
          </label>
        ))}
      </fieldset>
      {depth ? <p data-testid="countdown">{left > 0 ? clock(left) : "Time up"}</p> : null}
      {STAGES.map((s) => (
        <p key={s}>
          <label>
            {s} answer
            <br />
            <textarea
              rows={2}
              cols={60}
              disabled={reveal}
              value={answers[s as Stage] ?? ""}
              onInput={(e) => setAnswers({ ...answers, [s]: (e.target as HTMLTextAreaElement).value })}
            />
          </label>
        </p>
      ))}
      <p>
        <label>
          Final figure <input type="text" disabled={reveal} value={figure} onInput={(e) => setFigure((e.target as HTMLInputElement).value)} />
        </label>{" "}
        <button type="button" disabled={reveal} onClick={() => finish(false)}>Submit figure</button>{" "}
        <button type="button" disabled={reveal} onClick={() => finish(true)}>Give up</button>
      </p>
      {verdict ? <p>Your figure is <strong data-testid="verdict">{verdict}</strong>.</p> : null}
      {reveal ? (
        <section>
          <h3>Worked answer</h3>
          <p>Reference value: <span data-testid="reference">{reference.toLocaleString("en-GB")}</span> (tolerance factor {item.tolerance ?? 1.5})</p>
          <div data-testid="estimation-tree">
            <p>{shownDepth?.equation}</p>
            <ol>
              {shownDepth?.steps.map((s) => (
                <li key={s.id}>{s.label}: {s.expected?.toLocaleString("en-GB")}</li>
              ))}
            </ol>
          </div>
          {item.check ? <p>Second method: {item.check.method}</p> : null}
          {item.sensitive ? <p>Most sensitive input: {item.sensitive}</p> : null}
        </section>
      ) : null}
    </div>
  );
}

const W = 480;
const H = 240;
const PAD = 32;

function Chart({ chart }: { chart: NonNullable<ContentItem["chart"]> }) {
  const all = chart.series.flatMap((s) => s.values);
  const max = Math.max(...all, 1);
  const n = chart.x.length;
  const px = (i: number) => PAD + (i * (W - 2 * PAD)) / Math.max(n - 1, 1);
  const py = (v: number) => H - PAD - (v / max) * (H - 2 * PAD);
  const label = `${chart.kind} chart in ${chart.unit}: ${chart.series.map((s) => s.name).join(", ")} by ${chart.x[0]} to ${chart.x[n - 1]}`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="currentColor" />
      <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="currentColor" />
      {chart.series.map((s) =>
        chart.kind === "line" ? (
          <polyline key={s.name} fill="none" stroke="currentColor" points={s.values.map((v, i) => `${px(i)},${py(v)}`).join(" ")} />
        ) : (
          s.values.map((v, i) => (
            <rect key={`${s.name}${i}`} x={px(i) - 8} y={py(v)} width={16} height={H - PAD - py(v)} fill="currentColor" />
          ))
        ),
      )}
    </svg>
  );
}

function ChartSet({ item }: { item: ContentItem }) {
  const chart = item.chart!;
  const insights = item.insights ?? [];
  const [shows, setShows] = useState("");
  const [implies, setImplies] = useState("");
  const [asks, setAsks] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>(insights.map(() => false));
  const [result, setResult] = useState<number | null>(null);

  const done = () => {
    const value = chartScore(ticks);
    addAttempt({ id: newId(item), itemId: item.id, type: "chart", at: Date.now(), detail: { score: value } });
    setResult(value);
  };

  return (
    <div>
      <p>{item.prompt}</p>
      <Chart chart={chart} />
      <details>
        <summary>Show data table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{chart.unit}</th>
              {chart.series.map((s) => (
                <th scope="col" key={s.name}>{s.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.x.map((x, i) => (
              <tr key={x}>
                <th scope="row">{x}</th>
                {chart.series.map((s) => (
                  <td key={s.name}>{s.values[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p><label>What the chart shows<br /><textarea rows={3} cols={60} value={shows} onInput={(e) => setShows((e.target as HTMLTextAreaElement).value)} /></label></p>
      <p><label>Implication<br /><textarea rows={3} cols={60} value={implies} onInput={(e) => setImplies((e.target as HTMLTextAreaElement).value)} /></label></p>
      <p><label>Next request<br /><textarea rows={3} cols={60} value={asks} onInput={(e) => setAsks((e.target as HTMLTextAreaElement).value)} /></label></p>
      {!revealed ? <button type="button" onClick={() => setRevealed(true)}>Show expected insights</button> : null}
      {revealed ? (
        <fieldset disabled={result !== null}>
          <legend>Tick the insights your answer contained</legend>
          {insights.map((ins, i) => (
            <p key={ins.id}>
              <label>
                <input
                  type="checkbox"
                  checked={ticks[i] ?? false}
                  onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? (e.target as HTMLInputElement).checked : t)))}
                />{" "}
                {ins.text}
              </label>
            </p>
          ))}
          <button type="button" onClick={done}>Score</button>
        </fieldset>
      ) : null}
      {result !== null ? (
        <p>Chart score: <span data-testid="chart-score">{ticks.filter(Boolean).length} of {ticks.length} ({result.toFixed(2)})</span></p>
      ) : null}
    </div>
  );
}

function speechAvailable(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return typeof w.speechSynthesis !== "undefined" && typeof w.SpeechSynthesisUtterance !== "undefined";
}

function Audio({ item }: { item: ContentItem }) {
  const chapters = item.chapters ?? [];
  const [paused, setPaused] = useState(false);
  const speech = speechAvailable();

  const speakFrom = (i: number) => {
    const ch = chapters[i];
    if (!ch) return;
    const u = new (window as any).SpeechSynthesisUtterance(`${ch.title}. ${ch.script}`);
    u.onend = () => speakFrom(i + 1);
    (window as any).speechSynthesis.speak(u);
  };
  const play = () => {
    const synth = (window as any).speechSynthesis;
    if (paused) {
      synth.resume();
      setPaused(false);
      return;
    }
    addAttempt({ id: newId(item), itemId: item.id, type: "audio", at: Date.now() });
    speakFrom(0);
  };

  return (
    <div>
      {speech ? (
        <p>
          <button type="button" onClick={play}>Play</button>{" "}
          <button type="button" onClick={() => { (window as any).speechSynthesis.pause(); setPaused(true); }}>Pause</button>{" "}
          <button type="button" onClick={() => { (window as any).speechSynthesis.cancel(); setPaused(false); }}>Stop</button>
        </p>
      ) : (
        <p data-testid="no-speech">Speech synthesis is not available in this browser.</p>
      )}
      {chapters.map((c) => (
        <section key={c.title}>
          <h3>{c.title}</h3>
          <p>{c.script}</p>
        </section>
      ))}
    </div>
  );
}

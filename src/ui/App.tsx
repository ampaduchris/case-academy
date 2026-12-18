// Practice mode screens (spec section 6) and the page shell. Styled to DESIGN.md by session 3.9f (closes DEV-018).
import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { rangeVerdict } from "../maths/estimation";
import { score } from "../scorer";
import type { Attempt, Scorecard } from "../scorer";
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
import { ScorecardView } from "./Scorecard";
import { Interview } from "./Interview";
import { Chart } from "./Chart";
import { AssumeLine, Figures, Shown } from "./assume";
import { Plan } from "./Plan";
import { Settings } from "./Settings";
import { Rubric } from "./Rubric";
import { Sources } from "./Sources";
import { Dictate } from "./Dictate";
import { ClockAnnouncer, SAY } from "./announce";
import { Live, focusEl, focusHeading, useAnnouncer, useOnChange } from "./Live";

const GROUP_TITLES = { case: "Cases", estimation: "Estimations", chart: "Chart sets", audio: "Audio episodes" } as const;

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

const first = { current: true };

function useHash(): string {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setH(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return h;
}

export const ROUTES = ["practice", "interview", "plan", "rubric", "sources", "settings"] as const;
export type Route = (typeof ROUTES)[number];

/** The route a fragment names (REQ-001). An unknown fragment is Practice. */
export function routeOf(hash: string): Route {
  const m = /^#\/([a-z]+)(?:\/|$)/.exec(hash);
  return (ROUTES as readonly string[]).includes(m?.[1] ?? "") ? (m![1] as Route) : "practice";
}

const LINKS: [Route, string][] = [["practice", "Practice"], ["interview", "Interview"], ["plan", "Plan"], ["rubric", "Rubric"], ["sources", "Sources"], ["settings", "Settings"]];

/** DESIGN.md 4.1: "page" on a route's own screen, "true" on a child screen. */
function currentOf(hash: string, route: Route, link: Route): "page" | "true" | undefined {
  if (route !== link) return undefined;
  const own = route === "practice" ? !hash.startsWith("#/practice/") : hash === `#/${route}`;
  return own ? "page" : "true";
}

export function App() {
  const hash = useHash();
  const route = routeOf(hash);
  useEffect(() => {
    // Move focus to the new screen's heading, but not on first load (REQ-195).
    if (first.current) { first.current = false; return; }
    focusHeading();
  }, [hash]);
  return (
    <div class="shell">
      <header class="top">
        <a class="brand" href="#/practice">case-academy</a>
        <nav aria-label="Main">
          {LINKS.map(([r, label]) => (
            <a key={r} href={`#/${r}`} aria-current={currentOf(hash, route, r)}>{label}</a>
          ))}
        </nav>
      </header>
      <main>
        {route === "interview" ? <Interview /> : route === "plan" ? <Plan /> : route === "settings" ? <Settings /> : route === "rubric" ? <Rubric /> : route === "sources" ? <Sources /> : <PracticeApp />}
      </main>
    </div>
  );
}

function PracticeApp() {
  const id = useHashId();
  const item = id ? findItem(id) : undefined;
  return item ? <Item key={item.id} item={item} /> : <List />;
}

function List() {
  const groups = groupPractice(CONTENT, attemptCounts());
  const section = (g: (typeof groups)[number]) => (
    <section class="stack" key={g.type}>
      <h2>{GROUP_TITLES[g.type]}</h2>
      <ul class="rows">
        {g.items.map((i) => (
          <li key={i.id}>
            <a href={`#/practice/${i.id}`}>{i.title}</a>
            <span class="small quiet" data-testid={`attempts-${i.id}`}>{i.attempts === 1 ? "1 attempt" : `${i.attempts} attempts`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
  const of = (types: string[]) => groups.filter((g) => types.includes(g.type)).map(section);
  return (
    <>
      <div class="head"><h1>Practice</h1></div>
      <div class="halves">
        <div class="stack-l">{of(["case", "chart"])}</div>
        <div class="stack-l">{of(["estimation", "audio"])}</div>
      </div>
    </>
  );
}

/** A child screen's heading: the route name small, the item title large (DESIGN.md 4.2). */
function ItemHead({ item, children }: { item: ContentItem; children?: ComponentChildren }) {
  return (
    <div class="head">
      <h1 class="kicker">Practice</h1>
      <h2 class="title">{item.title}</h2>
      {children}
      <p class="small"><a href="#/practice">All practice items</a></p>
    </div>
  );
}

function Item({ item }: { item: ContentItem }) {
  if (item.type === "case") return <PracticeCase item={item} />;
  if (item.type === "estimation") return <Estimation item={item} />;
  if (item.type === "chart") return <ChartSet item={item} />;
  return <Audio item={item} />;
}

const newId = (item: ContentItem) => `${item.id}-${Date.now().toString(36)}`;

function PracticeCase({ item }: { item: ContentItem }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<StageAnswers>({});
  const [keyShown, setKeyShown] = useState(false);
  const [card, setCard] = useState<Scorecard | null>(null);
  const [attemptDone, setAttemptDone] = useState<Attempt | null>(null);

  if (card) {
    return (
      <ScorecardView
        card={card}
        kicker="Practice"
        title={item.title}
        backHref="#/practice"
        backLabel="All practice items"
        stages
        {...(attemptDone ? { attempt: attemptDone, review: { attempt: attemptDone, prompt: item.prompt ?? "" } } : {})}
      />
    );
  }
  const stage = STAGES[step]!;
  const answer = answers[stage] ?? "";
  const last = step === STAGES.length - 1;
  const stageHead = useRef<HTMLHeadingElement>(null);
  useOnChange(step, () => focusEl(stageHead.current));

  const next = () => {
    if (!last) {
      setStep(step + 1);
      setKeyShown(false);
      return;
    }
    const attempt = buildPracticeAttempt({ id: newId(item), item, answers });
    const scored = score(attempt, toScorerItem(item));
    addAttempt({ id: attempt.id, itemId: item.id, type: "case", at: Date.now(), detail: { scores: scored.scores } });
    setAttemptDone(attempt);
    setCard(scored);
  };

  const stageText = (i: number): [string, boolean] => {
    const s = STAGES[i]!;
    const has = (answers[s] ?? "").trim() !== "";
    if (i === step) return ["this stage", false];
    if (i > step) return ["to come", false];
    return has ? ["answered", true] : ["left empty", false];
  };
  const keyText = item.key?.[stage] ?? "";

  return (
    <>
      <ItemHead item={item} />
      <div class="split">
        <div class="side stack">
          <ol class="stepper static" aria-label="Stages">
            {STAGES.map((s, i) => {
              const [word, seen] = stageText(i);
              return (
                <li key={s} class={seen ? "seen" : ""} aria-current={i === step ? "step" : undefined}>
                  <span class="name">{s}</span>
                  <span class="st">{word}</span>
                </li>
              );
            })}
          </ol>
        </div>
        <div class="work stack-l">
          <div class="stack"><Shown text={item.prompt ?? ""} item={item} /></div>
          <section class="stack">
            <div>
              <h3 ref={stageHead}>{stage}</h3>
              <p class="small quiet">Stage {step + 1} of {STAGES.length}</p>
            </div>
            <div class="field">
              <label for="stage-answer">{stage} answer</label>
              <textarea
                id="stage-answer"
                rows={5}
                value={answer}
                onInput={(e) => setAnswers({ ...answers, [stage]: (e.target as HTMLTextAreaElement).value })}
              />
            </div>
            <div class="actions">
              <button type="button" disabled={!canShowKey(answer)} onClick={() => setKeyShown(true)}>Show worked key</button>
              <button type="button" class="primary" onClick={next}>{last ? "Finish and score" : "Next stage"}</button>
              <Dictate key={stage} value={answer} onText={(v) => setAnswers({ ...answers, [stage]: v })} />
            </div>
          </section>
          {keyShown ? (
            <section class="notice">
              <h3>Worked key</h3>
              <p data-testid="worked-key"><Figures text={keyText} inputs={item.inputs} /></p>
              <AssumeLine text={keyText} inputs={item.inputs} />
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

const STEP_IDS = /[a-z][a-z0-9_]*/g;

function Estimation({ item }: { item: ContentItem }) {
  const [depth, setDepth] = useState<DepthId | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [answers, setAnswers] = useState<StageAnswers>({});
  const [figure, setFigure] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [said, say] = useAnnouncer();
  const clockAt = useRef({ startedAt: 0, now: 0 });
  clockAt.current = { startedAt, now };
  const announcer = useRef<ClockAnnouncer | null>(null);

  useEffect(() => {
    if (!depth || submitted || gaveUp) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [depth, submitted, gaveUp]);
  // REQ-197: one minute left and time up, each once, never every second
  useEffect(() => {
    const m = announcer.current?.read();
    if (m) say(m);
  }, [now]);

  const choose = (d: DepthId) => {
    const t = Date.now();
    setDepth(d);
    setStartedAt(t);
    setNow(t);
    clockAt.current = { startedAt: t, now: t };
    announcer.current = new ClockAnnouncer(DEPTHS.find((x) => x.id === d)!.seconds, () => clockAt.current.now - clockAt.current.startedAt);
  };
  const seconds = depth ? DEPTHS.find((d) => d.id === depth)!.seconds : 0;
  const left = depth ? seconds - Math.floor((now - startedAt) / 1000) : 0;
  const reveal = canReveal({ submitted, gaveUp });
  const reference = item.reference?.expected ?? 0;
  const verdict = submitted ? rangeVerdict(figure, reference, item.tolerance) : null;
  const shownDepth = item.depths?.[depth ?? "full"];
  const inputsShown = (item.inputs ?? []).filter((i) => (shownDepth?.steps ?? []).some((s) => (s.formula ?? "").match(STEP_IDS)?.includes(i.id)));

  const finish = (gave: boolean) => {
    const attempt = buildPracticeAttempt({ id: newId(item), item, answers, gaveUp: gave, depth: depth ?? "full" });
    addAttempt({
      id: attempt.id, itemId: item.id, type: "estimation", at: Date.now(),
      detail: { depth, figure: gave ? null : figure, gaveUp: gave },
    });
    announcer.current = null;
    if (gave) setGaveUp(true);
    else setSubmitted(true);
  };

  const zero = left <= 0;
  const late = depth !== null && !reveal && !zero && left <= 60;
  const words = submitted ? "left when you submitted" : zero ? "" : late ? "less than one minute left" : "left";

  return (
    <>
      <ItemHead item={item} />
      <div class="split">
        <div class="side stick stack">
          <Live messages={said} />
          {depth && !gaveUp ? (
            <div>
              <p class={late || (zero && !submitted) ? "clock late" : "clock"} data-testid="countdown">{left > 0 ? clock(left) : "Time up"}</p>
              {words ? <p class="state">{words}</p> : null}
            </div>
          ) : null}
          <fieldset disabled={reveal}>
            <legend>Depth</legend>
            {DEPTHS.map((d) => (
              <label key={d.id} class="check">
                <input type="radio" name="depth" checked={depth === d.id} onChange={() => choose(d.id)} />
                <span>{d.label}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <div class="work stack-l">
          <div class="stack"><Shown text={item.prompt ?? ""} item={item} /></div>
          <section class="stack">
            {STAGES.map((s) => (
              <div class="field" key={s}>
                <label for={`est-${s}`}>{s} answer</label>
                <textarea
                  id={`est-${s}`}
                  rows={2}
                  disabled={reveal}
                  value={answers[s as Stage] ?? ""}
                  onInput={(e) => setAnswers({ ...answers, [s]: (e.target as HTMLTextAreaElement).value })}
                />
                {reveal ? null : <div class="actions"><Dictate value={answers[s as Stage] ?? ""} onText={(v) => setAnswers({ ...answers, [s]: v })} /></div>}
              </div>
            ))}
            <div class="field short">
              <label for="est-figure">Final figure</label>
              <input id="est-figure" type="text" disabled={reveal} value={figure} onInput={(e) => setFigure((e.target as HTMLInputElement).value)} />
            </div>
            <div class="actions">
              <button type="button" class="primary" disabled={reveal} onClick={() => finish(false)}>Submit figure</button>
              <button type="button" disabled={reveal} onClick={() => finish(true)}>Give up</button>
            </div>
          </section>
          {verdict ? (
            <p class="prompt">Your figure is <strong class={verdict === "within range" ? "good" : "flag"} data-testid="verdict">{verdict}</strong>.</p>
          ) : null}
          {reveal ? (
            <section class="stack">
              <h3>Worked answer</h3>
              <p>Reference value: <strong class="num" data-testid="reference">{reference.toLocaleString("en-GB")}</strong> (tolerance factor {item.tolerance ?? 1.5})</p>
              <div class="stack" data-testid="estimation-tree">
                <p>{shownDepth?.equation}</p>
                <ol class="steps">
                  {shownDepth?.steps.map((s) => (
                    <li key={s.id}>{s.label}: <span class="num">{s.expected?.toLocaleString("en-GB")}</span></li>
                  ))}
                </ol>
              </div>
              {inputsShown.length > 0 ? (
                <div class="scroll" tabIndex={0} role="region" aria-label="Inputs">
                  <table>
                    <thead><tr><th scope="col" class="r">Input</th><th scope="col">Unit</th><th scope="col">Basis</th></tr></thead>
                    <tbody>
                      {inputsShown.map((i) => (
                        <tr key={i.id}>
                          <td class="r">{i.value.toLocaleString("en-GB")}</td>
                          <td>{i.unit}</td>
                          <td>{i.anchor ? <a href="#/sources">Source {i.anchor}</a> : "Assumption"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {item.check ? <p>Second method: {item.check.method}</p> : null}
              {item.sensitive ? <p>Most sensitive input: {item.sensitive}</p> : null}
            </section>
          ) : null}
        </div>
      </div>
    </>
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
  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div class="field">
      <label for={id}>{label}</label>
      <textarea id={id} rows={3} value={value} onInput={(e) => set((e.target as HTMLTextAreaElement).value)} />
    </div>
  );

  return (
    <>
      <ItemHead item={item} />
      <div class="halves">
        <div class="stack">
          <p class="prompt">{item.prompt}</p>
          <Chart chart={chart} assumption={item.assumption === true} anchor={item.anchor} />
        </div>
        <div class="stack-l">
          <section class="stack">
            {field("chart-shows", "What the chart shows", shows, setShows)}
            {field("chart-implies", "Implication", implies, setImplies)}
            {field("chart-asks", "Next request", asks, setAsks)}
            {!revealed ? <div class="actions"><button type="button" onClick={() => setRevealed(true)}>Show expected insights</button></div> : null}
          </section>
          {revealed ? (
            <section class="stack">
              <fieldset disabled={result !== null}>
                <legend>Tick the insights your answer contained</legend>
                {insights.map((ins, i) => (
                  <label key={ins.id} class="check">
                    <input
                      type="checkbox"
                      checked={ticks[i] ?? false}
                      onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? (e.target as HTMLInputElement).checked : t)))}
                    />
                    <span>{ins.text}</span>
                  </label>
                ))}
              </fieldset>
              <div class="actions"><button type="button" class="primary" disabled={result !== null} onClick={done}>Score</button></div>
              {result !== null ? (
                <p>Chart score: <strong class="num" data-testid="chart-score">{ticks.filter(Boolean).length} of {ticks.length} ({result.toFixed(2)})</strong></p>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </>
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
    <>
      <ItemHead item={item}>
        {speech ? (
          <div class="actions">
            <button type="button" class="primary" onClick={play}>Play</button>
            <button type="button" onClick={() => { (window as any).speechSynthesis.pause(); setPaused(true); }}>Pause</button>
            <button type="button" onClick={() => { (window as any).speechSynthesis.cancel(); setPaused(false); }}>Stop</button>
          </div>
        ) : (
          <p class="small" data-testid="no-speech">Speech synthesis is not available in this browser.</p>
        )}
      </ItemHead>
      <div class="stack-l">
        {chapters.map((c) => (
          <section class="stack" key={c.title}>
            <h3>{c.title}</h3>
            <p class="prompt">{c.script}</p>
          </section>
        ))}
      </div>
    </>
  );
}

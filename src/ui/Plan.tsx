// Sprint plan screens (spec section 10): diagnostic, skill map, spaced drills. Styled to DESIGN.md by session 3.9f.
import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { buildPracticeAttempt, chartScore, toScorerItem, type ContentItem, type StageAnswers } from "../engine/practice";
import { score } from "../scorer";
import { PART_KINDS, finishDiagnostic, recordPart, startProgress, type PartResult } from "../plan/diagnostic";
import { applySpacing, drillResult, queue } from "../plan/drills";
import { applyResult, skillRows, weakest, type Skill } from "../plan/skills";
import { Chart } from "./Chart";
import { CONTENT, findItem } from "./content";
import { SprintRun } from "./SprintRun";
import { Shown } from "./assume";
import { Dictate } from "./Dictate";
import { focusHeading, useOnChange } from "./Live";
import { completeDiagnostic, loadState, saveDiagnostic, saveDrillResult, storageNotice } from "./store";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PART_LABELS: Record<string, string> = {
  opening: "Case opening", estimation: "Estimation", chart: "Chart", sprint: "Maths sprint", conclusion: "Conclusion",
};
const DRILLS = CONTENT.filter((i) => i.type === "drill") as unknown as (ContentItem & { skill: Skill; instruction: string; model: string; ticks: string[] })[];
const FORM = CONTENT.find((i) => i.type === "diagnostic") as unknown as { id: string; parts: { kind: string; ref?: string; seed?: number }[] } | undefined;

const useHash = (): string => {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setH(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return h;
};
const go = (hash: string) => { window.location.hash = hash; };

export function Plan() {
  const hash = useHash();
  const drill = /^#\/plan\/drill\/([a-z0-9-]+)$/.exec(hash)?.[1];
  const child = hash === "#/plan/diagnostic" || drill !== undefined;
  const body = hash === "#/plan/diagnostic" ? <Diagnostic /> : drill ? <Drill id={drill} /> : <PlanHome />;
  return (
    <>
      {child ? null : <div class="head"><h1>Sprint plan</h1></div>}
      <div class="stack-l">
        {storageNotice() ? <p class="notice warn" data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null}
        {body}
      </div>
    </>
  );
}

/** A child screen's heading: the route name small, the screen's title large (DESIGN.md 4.2). */
function Head({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <div class="head">
      <h1 class="kicker">Sprint plan</h1>
      <h2 class="title">{title}</h2>
      {children}
    </div>
  );
}

/** DESIGN.md 4.11: five segments, filled up to the level. */
function SkillBar({ label, level, text }: { label: string; level: number; text: string }) {
  return (
    <svg class="bar" viewBox="0 0 104 4" preserveAspectRatio="none" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={5} aria-valuenow={level} aria-valuetext={text}>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={i * 21} y={0} width={20} height={4} class={i < level ? "on" : undefined} />
      ))}
    </svg>
  );
}

function PlanHome() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const st = loadState();
  const q = queue(DRILLS.map((d) => ({ id: d.id, skill: d.skill })), st.drills, st.skills, now);
  const rows = skillRows(st.skills);
  const [w1, w2] = weakest(st.skills);
  return (
    <div class="split">
      <div class="side stack-l">
        <section class="stack">
          <h2>Skill map</h2>
          <p data-testid="weakest">Weakest skills: <strong>{cap(w1)}</strong> and <strong>{cap(w2)}</strong></p>
          <ul class="skills">
            {rows.map((r) => {
              const text = r.measured ? `${r.level} of 5` : "not yet measured";
              return (
                <li key={r.skill}>
                  <span data-testid={`skill-${r.skill}`}>{`${cap(r.skill)}: ${text}`}</span>
                  <SkillBar label={`${cap(r.skill)} level`} level={r.measured ? r.level : 0} text={text} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div class="work stack-l">
        <section class="stack">
          <h2>Diagnostic</h2>
          <p>Five parts: a case opening, an estimation, a chart, a maths sprint and a conclusion. You can pause after each part.</p>
          <div class="actions">
            {st.diagnostic ? (
              <button type="button" class="primary" onClick={() => go("#/plan/diagnostic")}>Resume diagnostic (part {st.diagnostic.next + 1} of 5)</button>
            ) : (
              <button type="button" class="primary" disabled={!FORM} onClick={() => { saveDiagnostic(startProgress(FORM!.id)); go("#/plan/diagnostic"); }}>Start diagnostic</button>
            )}
          </div>
        </section>
        <section class="stack">
          <h2>Drills</h2>
          <ol class="rows" data-testid="queue">
            {q.ids.map((id) => {
              const d = DRILLS.find((x) => x.id === id)!;
              return (
                <li key={id}>
                  <a href={`#/plan/drill/${id}`}>{d.title}</a>
                  <span class="small quiet">{cap(d.skill)}</span>
                </li>
              );
            })}
          </ol>
          {q.ids.length === 0 ? (
            <p data-testid="next-due">{q.nextDueAt === null ? "All drills are done." : `Next drill due at ${new Date(q.nextDueAt).toLocaleTimeString("en-GB")}.`}</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Drill({ id }: { id: string }) {
  const drill = DRILLS.find((d) => d.id === id);
  const [answer, setAnswer] = useState("");
  const [shown, setShown] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>(() => (drill?.ticks ?? []).map(() => false));
  const [result, setResult] = useState<number | null>(null);
  if (!drill) return <p>No such drill. <a href="#/plan">Back to plan</a></p>;
  const record = () => {
    const r = drillResult(ticks.filter(Boolean).length, ticks.length);
    const st = loadState();
    saveDrillResult(id, applySpacing(st.drills[id], r, Date.now()), applyResult(st.skills, drill.skill, r));
    setResult(r);
  };
  return (
    <>
      <Head title={drill.title}>
        <p>Skill: {drill.skill}</p>
        <p class="small"><a href="#/plan">Back to plan</a></p>
      </Head>
      <div class="halves">
        <div class="stack-l">
          <p class="prompt" data-testid="drill-instruction">{drill.instruction}</p>
          <div class="stack">
            <div class="field">
              <label for="drill-answer">Your answer</label>
              <textarea id="drill-answer" rows={5} disabled={result !== null} value={answer} onInput={(e) => setAnswer((e.target as HTMLTextAreaElement).value)} />
            </div>
            {!shown ? <div class="actions"><button type="button" disabled={answer.trim() === ""} onClick={() => setShown(true)}>Show model answer</button></div> : null}
          </div>
        </div>
        {shown ? (
          <div class="stack-l">
            <section class="notice">
              <h3>Model answer</h3>
              <p data-testid="drill-model">{drill.model}</p>
            </section>
            <section class="stack">
              <fieldset disabled={result !== null}>
                <legend>Tick what your answer did</legend>
                {drill.ticks.map((t, i) => (
                  <label class="check" key={t}>
                    <input type="checkbox" checked={ticks[i] ?? false} onChange={(e) => setTicks(ticks.map((v, j) => (j === i ? (e.target as HTMLInputElement).checked : v)))} />
                    <span>{t}</span>
                  </label>
                ))}
              </fieldset>
              {result === null ? <div class="actions"><button type="button" class="primary" onClick={record}>Record result</button></div> : null}
              {result !== null ? <p data-testid="drill-result">Result: <strong class="num">{ticks.filter(Boolean).length} of {ticks.length} ({result.toFixed(2)})</strong></p> : null}
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}

// ---- diagnostic (REQ-120, REQ-121) ----

function Diagnostic() {
  const [, bump] = useState(0);
  const progress = loadState().diagnostic;
  if (!FORM) return <p>No diagnostic form.</p>;
  if (!progress) return <p>No diagnostic in progress. <a href="#/plan">Back to plan</a></p>;
  const n = progress.next;
  const spec = FORM.parts[n]!;
  const done = (r: PartResult) => {
    const next = recordPart(progress, r);
    if (next.next === PART_KINDS.length) {
      completeDiagnostic(finishDiagnostic(next));
      go("#/plan");
    } else {
      saveDiagnostic(next);
      bump((x) => x + 1);
    }
  };
  const item = spec.ref ? findItem(spec.ref) : undefined;
  return (
    <>
    <FocusOnPart n={n} />
    <div key={n}>
      <Head title={`Part ${n + 1} of 5: ${PART_LABELS[spec.kind]}`}>
        <p class="small"><a href="#/plan">Pause diagnostic</a></p>
      </Head>
      {spec.kind === "opening" && item ? <Opening item={item} done={done} /> : null}
      {spec.kind === "estimation" && item ? <EstimationPart item={item} done={done} /> : null}
      {spec.kind === "chart" && item ? <ChartPart item={item} done={done} /> : null}
      {spec.kind === "sprint" ? <SprintPart seed={spec.seed ?? 0} done={done} /> : null}
      {spec.kind === "conclusion" && item ? <Conclusion item={item} done={done} /> : null}
    </div>
    </>
  );
}

const FinishPart = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => (
  <div class="actions"><button type="button" class="primary" disabled={disabled} onClick={onClick}>Finish part</button></div>
);
const Field = ({ label, rows = 3, value, set }: { label: string; rows?: number; value: string; set: (v: string) => void }) => {
  const id = `part-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} onInput={(e) => set((e.target as HTMLTextAreaElement).value)} />
      <div class="actions"><Dictate value={value} onText={set} /></div>
    </div>
  );
};

/**
 * REQ-195: each part of the diagnostic is a new screen, so focus moves to its heading. Not on first show.
 * This runs after the part has rendered, so a field that already took focus (the sprint's answer field) keeps it.
 */
function FocusOnPart({ n }: { n: number }) {
  useOnChange(n, () => {
    const a = document.activeElement;
    if (a instanceof HTMLElement && a.closest("main") && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
    focusHeading();
  });
  return null;
}

/** Scores for one part come from the scorer on a practice-style attempt. A dimension the scorer leaves null counts as 1. */
function scored(item: ContentItem, answers: StageAnswers, depth: "quick" | "full" = "full") {
  const attempt = buildPracticeAttempt({ id: `diagnostic-${item.id}`, item, answers, depth });
  return score(attempt, toScorerItem(item, depth)).scores;
}

function Opening({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const [ask, setAsk] = useState("");
  const [build, setBuild] = useState("");
  return (
    <div class="halves">
      <div class="stack">
        <Shown text={item.prompt ?? ""} item={item} />
        <p>Structure only: ask your questions, then set out how you would split the problem.</p>
      </div>
      <div class="stack-l">
        <div class="stack">
          <Field label="Ask answer" value={ask} set={setAsk} />
          <Field label="Build answer" value={build} set={setBuild} />
        </div>
        <FinishPart onClick={() => { const s = scored(item, { Ask: ask, Build: build }); done({ kind: "opening", ask: s.ask ?? 1, build: s.build ?? 1 }); }} />
      </div>
    </div>
  );
}

function EstimationPart({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const [build, setBuild] = useState("");
  const [compute, setCompute] = useState("");
  const [check, setCheck] = useState("");
  const [figure, setFigure] = useState("");
  return (
    <div class="halves">
      <div class="stack">
        <Shown text={item.prompt ?? ""} item={item} />
        <p>Depth: 3 minutes.</p>
      </div>
      <div class="stack-l">
        <div class="stack">
          <Field label="Build answer" rows={2} value={build} set={setBuild} />
          <Field label="Compute answer" rows={2} value={compute} set={setCompute} />
          <Field label="Check answer" rows={2} value={check} set={setCheck} />
          <div class="field short">
            <label for="part-figure">Final figure</label>
            <input id="part-figure" type="text" value={figure} onInput={(e) => setFigure((e.target as HTMLInputElement).value)} />
          </div>
        </div>
        <FinishPart
          onClick={() => {
            const s = scored(item, { Build: build, Compute: compute, Check: check, Conclude: figure.trim() === "" ? "" : `My estimate is ${figure.trim()}.` });
            done({ kind: "estimation", compute: s.compute ?? 1, check: s.check ?? 1 });
          }}
        />
      </div>
    </div>
  );
}

function ChartPart({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const insights = item.insights ?? [];
  const [shows, setShows] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>(insights.map(() => false));
  return (
    <div class="halves">
      <div class="stack">
        <p class="prompt">{item.prompt}</p>
        {item.chart ? <Chart chart={item.chart} assumption={item.assumption === true} anchor={item.anchor} /> : null}
      </div>
      <div class="stack-l">
        <div class="stack">
          <Field label="What the chart shows" value={shows} set={setShows} />
          {!revealed ? <div class="actions"><button type="button" onClick={() => setRevealed(true)}>Show expected insights</button></div> : null}
        </div>
        {revealed ? (
          <fieldset>
            <legend>Tick the insights your answer contained</legend>
            {insights.map((ins, i) => (
              <label class="check" key={ins.id}>
                <input type="checkbox" checked={ticks[i] ?? false} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? (e.target as HTMLInputElement).checked : t)))} />
                <span>{ins.text}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <FinishPart disabled={!revealed} onClick={() => done({ kind: "chart", share: chartScore(ticks) })} />
      </div>
    </div>
  );
}

function SprintPart({ seed, done }: { seed: number; done: (r: PartResult) => void }) {
  return (
    <SprintRun
      seed={seed}
      id={`diagnostic-sprint-${seed}`}
      done={(sp) => <FinishPart onClick={() => done({ kind: "sprint", right: sp.results.filter((r) => r.outcome === "right").length, total: sp.items.length })} />}
    />
  );
}

function Conclusion({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const [say, setSay] = useState("");
  return (
    <div class="halves">
      <div class="stack">
        <p>You have finished the analysis. These are the findings. Say your conclusion.</p>
        <ul class="steps" data-testid="findings">
          {(item.steps ?? []).map((s) => (
            <li key={s.id}>{s.label}: <span class="num">{s.expected?.toLocaleString("en-GB")}</span></li>
          ))}
        </ul>
      </div>
      <div class="stack-l">
        <Field label="Conclude answer" value={say} set={setSay} />
        <FinishPart onClick={() => { const s = scored(item, { Conclude: say }); done({ kind: "conclusion", conclude: s.conclude ?? 1 }); }} />
      </div>
    </div>
  );
}

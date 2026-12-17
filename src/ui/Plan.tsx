// Sprint plan screens (spec section 10): diagnostic, skill map, spaced drills. Unstyled semantic HTML (DEV-018).
import { useEffect, useState } from "preact/hooks";
import { buildPracticeAttempt, chartScore, toScorerItem, type ContentItem, type StageAnswers } from "../engine/practice";
import { score } from "../scorer";
import { PART_KINDS, finishDiagnostic, recordPart, startProgress, type PartResult } from "../plan/diagnostic";
import { applySpacing, drillResult, queue } from "../plan/drills";
import { applyResult, skillRows, weakest, type Skill } from "../plan/skills";
import { Chart } from "./Chart";
import { CONTENT, findItem } from "./content";
import { SprintRun } from "./SprintRun";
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
  return (
    <div>
      <h1>Sprint plan</h1>
      {storageNotice() ? <p data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null}
      {hash === "#/plan/diagnostic" ? <Diagnostic /> : drill ? <Drill id={drill} /> : <PlanHome />}
    </div>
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
    <div>
      <section>
        <h2>Diagnostic</h2>
        {st.diagnostic ? (
          <button type="button" onClick={() => go("#/plan/diagnostic")}>Resume diagnostic (part {st.diagnostic.next + 1} of 5)</button>
        ) : (
          <button type="button" disabled={!FORM} onClick={() => { saveDiagnostic(startProgress(FORM!.id)); go("#/plan/diagnostic"); }}>Start diagnostic</button>
        )}
      </section>
      <section>
        <h2>Skill map</h2>
        <ul>
          {rows.map((r) => (
            <li key={r.skill}>
              <span data-testid={`skill-${r.skill}`}>{r.measured ? `${cap(r.skill)}: ${r.level} of 5` : `${cap(r.skill)}: not yet measured`}</span>{" "}
              <meter min={0} max={5} value={r.level} aria-label={`${cap(r.skill)} level`}>{r.level} of 5</meter>
            </li>
          ))}
        </ul>
        <p data-testid="weakest">Weakest skills: {cap(w1)} and {cap(w2)}</p>
      </section>
      <section>
        <h2>Drills</h2>
        <ul data-testid="queue">
          {q.ids.map((id) => {
            const d = DRILLS.find((x) => x.id === id)!;
            return (
              <li key={id}>
                <a href={`#/plan/drill/${id}`}>{d.title}</a> ({d.skill})
              </li>
            );
          })}
        </ul>
        {q.ids.length === 0 ? (
          <p data-testid="next-due">{q.nextDueAt === null ? "All drills are done." : `Next drill due at ${new Date(q.nextDueAt).toLocaleTimeString("en-GB")}.`}</p>
        ) : null}
      </section>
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
    <section>
      <h2>{drill.title}</h2>
      <p>Skill: {drill.skill}</p>
      <p data-testid="drill-instruction">{drill.instruction}</p>
      <p>
        <label>
          Your answer
          <br />
          <textarea rows={4} cols={60} disabled={result !== null} value={answer} onInput={(e) => setAnswer((e.target as HTMLTextAreaElement).value)} />
        </label>
      </p>
      {!shown ? <button type="button" disabled={answer.trim() === ""} onClick={() => setShown(true)}>Show model answer</button> : null}
      {shown ? (
        <div>
          <p data-testid="drill-model">{drill.model}</p>
          <fieldset disabled={result !== null}>
            <legend>Tick what your answer did</legend>
            {drill.ticks.map((t, i) => (
              <p key={t}>
                <label>
                  <input type="checkbox" checked={ticks[i] ?? false} onChange={(e) => setTicks(ticks.map((v, j) => (j === i ? (e.target as HTMLInputElement).checked : v)))} /> {t}
                </label>
              </p>
            ))}
          </fieldset>
          {result === null ? <button type="button" onClick={record}>Record result</button> : null}
        </div>
      ) : null}
      {result !== null ? <p data-testid="drill-result">Result: {ticks.filter(Boolean).length} of {ticks.length} ({result.toFixed(2)})</p> : null}
      <p><a href="#/plan">Back to plan</a></p>
    </section>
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
    <section key={n}>
      <h2>Part {n + 1} of 5: {PART_LABELS[spec.kind]}</h2>
      <p><a href="#/plan">Pause diagnostic</a></p>
      {spec.kind === "opening" && item ? <Opening item={item} done={done} /> : null}
      {spec.kind === "estimation" && item ? <EstimationPart item={item} done={done} /> : null}
      {spec.kind === "chart" && item ? <ChartPart item={item} done={done} /> : null}
      {spec.kind === "sprint" ? <SprintPart seed={spec.seed ?? 0} done={done} /> : null}
      {spec.kind === "conclusion" && item ? <Conclusion item={item} done={done} /> : null}
    </section>
  );
}

const FinishPart = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => (
  <p><button type="button" disabled={disabled} onClick={onClick}>Finish part</button></p>
);
const Field = ({ label, rows = 3, value, set }: { label: string; rows?: number; value: string; set: (v: string) => void }) => (
  <p>
    <label>
      {label}
      <br />
      <textarea rows={rows} cols={60} value={value} onInput={(e) => set((e.target as HTMLTextAreaElement).value)} />
    </label>
  </p>
);

/** Scores for one part come from the scorer on a practice-style attempt. A dimension the scorer leaves null counts as 1. */
function scored(item: ContentItem, answers: StageAnswers, depth: "quick" | "full" = "full") {
  const attempt = buildPracticeAttempt({ id: `diagnostic-${item.id}`, item, answers, depth });
  return score(attempt, toScorerItem(item, depth)).scores;
}

function Opening({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const [ask, setAsk] = useState("");
  const [build, setBuild] = useState("");
  return (
    <div>
      <p>{item.prompt}</p>
      <p>Structure only: ask your questions, then set out how you would split the problem.</p>
      <Field label="Ask answer" value={ask} set={setAsk} />
      <Field label="Build answer" value={build} set={setBuild} />
      <FinishPart onClick={() => { const s = scored(item, { Ask: ask, Build: build }); done({ kind: "opening", ask: s.ask ?? 1, build: s.build ?? 1 }); }} />
    </div>
  );
}

function EstimationPart({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const [build, setBuild] = useState("");
  const [compute, setCompute] = useState("");
  const [check, setCheck] = useState("");
  const [figure, setFigure] = useState("");
  return (
    <div>
      <p>{item.prompt}</p>
      <p>Depth: 3 minutes.</p>
      <Field label="Build answer" rows={2} value={build} set={setBuild} />
      <Field label="Compute answer" rows={2} value={compute} set={setCompute} />
      <Field label="Check answer" rows={2} value={check} set={setCheck} />
      <p><label>Final figure <input type="text" value={figure} onInput={(e) => setFigure((e.target as HTMLInputElement).value)} /></label></p>
      <FinishPart
        onClick={() => {
          const s = scored(item, { Build: build, Compute: compute, Check: check, Conclude: figure.trim() === "" ? "" : `My estimate is ${figure.trim()}.` });
          done({ kind: "estimation", compute: s.compute ?? 1, check: s.check ?? 1 });
        }}
      />
    </div>
  );
}

function ChartPart({ item, done }: { item: ContentItem; done: (r: PartResult) => void }) {
  const insights = item.insights ?? [];
  const [shows, setShows] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>(insights.map(() => false));
  return (
    <div>
      <p>{item.prompt}</p>
      {item.chart ? <Chart chart={item.chart} /> : null}
      <Field label="What the chart shows" value={shows} set={setShows} />
      {!revealed ? <button type="button" onClick={() => setRevealed(true)}>Show expected insights</button> : null}
      {revealed ? (
        <fieldset>
          <legend>Tick the insights your answer contained</legend>
          {insights.map((ins, i) => (
            <p key={ins.id}>
              <label>
                <input type="checkbox" checked={ticks[i] ?? false} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? (e.target as HTMLInputElement).checked : t)))} /> {ins.text}
              </label>
            </p>
          ))}
        </fieldset>
      ) : null}
      <FinishPart disabled={!revealed} onClick={() => done({ kind: "chart", share: chartScore(ticks) })} />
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
    <div>
      <p>You have finished the analysis. These are the findings. Say your conclusion.</p>
      <ul data-testid="findings">
        {(item.steps ?? []).map((s) => (
          <li key={s.id}>{s.label}: {s.expected?.toLocaleString("en-GB")}</li>
        ))}
      </ul>
      <Field label="Conclude answer" value={say} set={setSay} />
      <FinishPart onClick={() => { const s = scored(item, { Conclude: say }); done({ kind: "conclusion", conclude: s.conclude ?? 1 }); }} />
    </div>
  );
}


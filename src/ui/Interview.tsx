// Interviewer mode screens (spec sections 7 and 9.1). Unstyled semantic HTML (DEV-018).
import { useEffect, useRef, useState } from "preact/hooks";
import { clock as mmss, type ContentItem } from "../engine/practice";
import {
  STYLE_TABLE, advance, canHint, canSend, clockState, drawSeed, endSession, parseSeed, requestHint, setStage, startSession, stepper, takeTurn,
  type Session, type Style,
} from "../interview/engine";
import { SPRINT_ITEM_S, describeResult, gradeItem, newSprint, record, summarise, type Sprint } from "../interview/sprint";
import { score } from "../scorer";
import type { Attempt, Scorecard, Stage } from "../scorer";
import { STAGES } from "../scorer/types";
import { toScorerItem } from "../engine/practice";
import type { MathsFamily } from "../maths/sprint";
import { ScorecardView } from "./Scorecard";
import { CONTENT } from "./content";
import { addAttempt, addSprint, clearCurrent, loadCurrent, saveCurrent, storageNotice } from "./store";

const INTERVIEW_ITEMS = CONTENT.filter((i) => i.type === "case" || i.type === "estimation");
const FAMILIES = CONTENT.filter((i) => i.type === "maths") as unknown as MathsFamily[];
const STYLES = Object.keys(STYLE_TABLE) as Style[];

const useHash = (): string => {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setH(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return h;
};

export function Interview() {
  const hash = useHash();
  return (
    <div>
      <h1>Interview</h1>
      {hash === "#/interview/sprint" ? <SprintPage /> : <InterviewPage />}
    </div>
  );
}

function Notice() {
  return storageNotice() ? <p data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null;
}

type Phase = { name: "setup" } | { name: "run" } | { name: "ended"; card: Scorecard | null; attempt: Attempt | null };

function InterviewPage() {
  const [phase, setPhase] = useState<Phase>({ name: "setup" });
  const [session, setSession] = useState<Session | null>(null);
  const [saved, setSaved] = useState(() => loadCurrent());
  // time: elapsed seconds = baseS plus the time since runStart while the clock runs
  const [baseS, setBaseS] = useState(0);
  const [runStart, setRunStart] = useState<number | null>(null);
  const [, setTick] = useState(0);

  const elapsed = (): number => baseS + (runStart === null ? 0 : (Date.now() - runStart) / 1000);
  const item = session ? INTERVIEW_ITEMS.find((i) => i.id === session.itemId) : undefined;
  const live = useRef({ session, elapsed });
  live.current = { session, elapsed };

  useEffect(() => {
    if (phase.name !== "run") return;
    const t = setInterval(() => {
      setTick((n) => n + 1);
      const { session: s, elapsed: e } = live.current;
      if (s && runStartRef.current !== null) {
        const next = advance(s, Math.floor(e()));
        if (next !== s) setSession(next);
      }
    }, 500);
    return () => clearInterval(t);
  }, [phase.name]);
  const runStartRef = useRef<number | null>(null);
  runStartRef.current = runStart;

  // REQ-137: keep the elapsed time when the page closes
  useEffect(() => {
    const save = () => {
      const { session: s, elapsed: e } = live.current;
      if (s && phase.name === "run") saveCurrent(s, e());
    };
    window.addEventListener("pagehide", save);
    return () => window.removeEventListener("pagehide", save);
  }, [phase.name]);

  if (phase.name === "ended") {
    if (!phase.card) {
      return (
        <section>
          <p>No turn was sent. The attempt was discarded.</p>
          <p><a href="#/interview" onClick={() => setPhase({ name: "setup" })}>Start another</a></p>
        </section>
      );
    }
    return <ScorecardView card={phase.card} events={phase.attempt?.events} backHref="#/interview" />;
  }

  if (phase.name === "setup") {
    return (
      <div>
        <Notice />
        {saved ? (
          <section>
            <p>An attempt was left open on this page.</p>
            <button type="button" onClick={() => { setSession(saved.session); setBaseS(saved.elapsedS); setRunStart(null); setPhase({ name: "run" }); }}>Resume</button>{" "}
            <button type="button" onClick={() => { clearCurrent(); setSaved(null); }}>Discard</button>
          </section>
        ) : null}
        <Setup
          onStart={(o) => {
            const it = INTERVIEW_ITEMS.find((i) => i.id === o.itemId)!;
            const s = startSession({ id: `${it.id}-${Date.now().toString(36)}`, item: it, style: o.style, seed: o.seed, pressure: o.pressure });
            setSession(s);
            setBaseS(0);
            setRunStart(Date.now());
            saveCurrent(s, 0);
            setPhase({ name: "run" });
          }}
        />
        <p><a href="#/interview/sprint">Maths sprint</a></p>
      </div>
    );
  }

  if (!session || !item) return null;
  return (
    <Run
      key={session.id}
      item={item}
      session={session}
      elapsedS={Math.floor(elapsed())}
      paused={runStart === null}
      onContinue={() => { setBaseS(elapsed()); setRunStart(Date.now()); }}
      onChange={(s) => { setSession(s); saveCurrent(s, elapsed()); }}
      onSend={(text) => {
        if (runStart === null) setRunStart(Date.now());
        const e = Math.floor(runStart === null ? baseS : elapsed());
        const next = takeTurn(session, item, text, e);
        setSession(next);
        saveCurrent(next, runStart === null ? baseS : elapsed());
      }}
      onEnd={() => {
        const e = Math.floor(elapsed());
        const attempt = endSession(session, item, e);
        clearCurrent();
        setSaved(null);
        setRunStart(null);
        if (!attempt) return setPhase({ name: "ended", card: null, attempt: null });
        const card = score(attempt, toScorerItem(item));
        addAttempt({ id: attempt.id, itemId: item.id, type: "interview", at: Date.now(), detail: { scores: card.scores, style: attempt.style, seed: attempt.seed } });
        setPhase({ name: "ended", card, attempt });
      }}
    />
  );
}

function Setup({ onStart }: { onStart: (o: { itemId: string; style: Style; seed: number; pressure: boolean }) => void }) {
  const [itemId, setItemId] = useState(INTERVIEW_ITEMS[0]?.id ?? "");
  const [style, setStyle] = useState<Style>("standard");
  const [pressure, setPressure] = useState(false);
  const [seedText, setSeedText] = useState(() => String(drawSeed(Math.random)));
  const seed = parseSeed(seedText);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (seed !== null) onStart({ itemId, style, seed, pressure }); }}>
      <p>
        <label>
          Item{" "}
          <select value={itemId} onChange={(e) => setItemId((e.target as HTMLSelectElement).value)}>
            {INTERVIEW_ITEMS.map((i) => (
              <option key={i.id} value={i.id}>{i.title}</option>
            ))}
          </select>
        </label>
      </p>
      <fieldset>
        <legend>Style</legend>
        {STYLES.map((s) => (
          <label key={s}>
            <input type="radio" name="style" checked={style === s} onChange={() => setStyle(s)} /> {STYLE_TABLE[s].label}{" "}
          </label>
        ))}
      </fieldset>
      <p>
        <label>
          <input type="checkbox" checked={pressure} onChange={(e) => setPressure((e.target as HTMLInputElement).checked)} /> Pressure events
        </label>
      </p>
      <p>
        <label>
          Seed <input type="text" value={seedText} onInput={(e) => setSeedText((e.target as HTMLInputElement).value)} />
        </label>
        {seed === null ? <span> A seed is a whole number from 0 to 4294967295.</span> : null}
      </p>
      <button type="submit" disabled={seed === null}>Start</button>
    </form>
  );
}

function Run(props: {
  item: ContentItem;
  session: Session;
  elapsedS: number;
  paused: boolean;
  onContinue: () => void;
  onChange: (s: Session) => void;
  onSend: (text: string) => void;
  onEnd: () => void;
}) {
  const { item, session, elapsedS, paused } = props;
  const [text, setText] = useState("");
  const [announced, setAnnounced] = useState(false);
  const c = clockState(session, elapsedS);
  useEffect(() => {
    if (c.state === "over" && !announced) setAnnounced(true);
  }, [c.state]);
  const st = stepper(session, item);
  const blocked = !canSend(session, elapsedS);
  return (
    <article>
      <h2>{item.title}</h2>
      <Notice />
      <p>
        <span data-testid="clock">{mmss(c.state === "over" ? c.overrunS : c.remainingS)}</span>{" "}
        {c.state === "over" ? <strong data-testid="over-label">over time</strong> : null}
      </p>
      <div role="status" aria-live="polite">{announced ? "Over time" : ""}</div>
      {paused ? (
        <p data-testid="paused">
          Clock paused. <button type="button" onClick={props.onContinue}>Continue</button>
        </p>
      ) : null}
      <ol aria-label="Stepper">
        {STAGES.map((s) => (
          <li key={s} aria-current={st.current === s ? "step" : undefined}>
            <button type="button" onClick={() => props.onChange(setStage(session, s))}>{s}</button>
            {st.seen.includes(s) ? "" : " (not yet seen)"}
          </li>
        ))}
      </ol>
      <ul data-testid="transcript">
        {session.turns.map((t, i) => (
          <li key={i}><strong>{t.who === "interviewer" ? "Interviewer" : "You"}:</strong> {t.say}</li>
        ))}
      </ul>
      {blocked ? <p>The interviewer is away. You can write notes.</p> : null}
      <p>
        <label>
          Your turn
          <br />
          <textarea rows={4} cols={60} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        </label>
      </p>
      <p>
        <button type="button" disabled={blocked || text.trim() === ""} onClick={() => { props.onSend(text); setText(""); }}>Send turn</button>{" "}
        {canHint(session) ? (
          <button
            type="button"
            onClick={() => {
              const stage: Stage = st.current ?? "Ask";
              props.onChange(requestHint(session, item, stage).session);
            }}
          >
            Hint
          </button>
        ) : null}{" "}
        <button type="button" onClick={props.onEnd}>End attempt</button>
      </p>
      {session.hintLog.length > 0 ? (
        <ul data-testid="hints">
          {session.hintLog.map((h, i) => (
            <li key={i}>{h.stage}: {h.text}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

// ---- maths sprint (REQ-110 to REQ-118) ----

function SprintPage() {
  const groups = [...new Set(FAMILIES.map((f) => f.group))].sort();
  const [seedText, setSeedText] = useState(() => String(drawSeed(Math.random)));
  const [chosen, setChosen] = useState<string[]>(groups);
  const [sprint, setSprint] = useState<Sprint | null>(null);
  const [id, setId] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [last, setLast] = useState<ReturnType<typeof describeResult> | null>(null);
  const [answer, setAnswer] = useState("");
  const live = useRef({ sprint, startedAt });
  live.current = { sprint, startedAt };

  const index = sprint ? sprint.results.length : 0;
  const done = sprint !== null && index >= sprint.items.length;

  const finish = (answerText: string | null) => {
    const { sprint: sp, startedAt: t0 } = live.current;
    if (!sp || sp.results.length >= sp.items.length) return;
    const it = sp.items[sp.results.length]!;
    const r = gradeItem(it, answerText, Date.now() - t0);
    const next = record(sp, r);
    setSprint(next);
    setLast(describeResult(it, r.outcome));
    setAnswer("");
    setStartedAt(Date.now());
    setNow(Date.now());
    addSprint({ id, seed: sp.seed, at: Date.now(), results: next.results });
  };

  useEffect(() => {
    if (!sprint || done) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - live.current.startedAt >= SPRINT_ITEM_S * 1000) finish(null);
    }, 250);
    return () => clearInterval(t);
  }, [sprint !== null, done]);

  const seed = parseSeed(seedText);
  if (!sprint) {
    return (
      <section>
        <h2>Maths sprint</h2>
        <p>Ten questions, {SPRINT_ITEM_S} seconds each.</p>
        <p>
          <label>
            Seed <input type="text" value={seedText} onInput={(e) => setSeedText((e.target as HTMLInputElement).value)} />
          </label>
        </p>
        <fieldset>
          <legend>Groups</legend>
          {groups.map((g) => (
            <label key={g}>
              <input type="checkbox" checked={chosen.includes(g)} onChange={(e) => setChosen((e.target as HTMLInputElement).checked ? [...chosen, g] : chosen.filter((x) => x !== g))} /> {g}{" "}
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          disabled={seed === null || chosen.length === 0}
          onClick={() => {
            setSprint(newSprint(FAMILIES, seed!, chosen));
            setId(`sprint-${Date.now().toString(36)}`);
            setStartedAt(Date.now());
            setNow(Date.now());
          }}
        >
          Start sprint
        </button>
        <p><a href="#/interview">Back to interviewer mode</a></p>
      </section>
    );
  }
  const item = sprint.items[index];
  const left = Math.max(0, SPRINT_ITEM_S - Math.floor((now - startedAt) / 1000));
  const sum = summarise(sprint);
  return (
    <section>
      <h2>Maths sprint</h2>
      {!done && item ? (
        <form onSubmit={(e) => { e.preventDefault(); finish(answer); }}>
          <p data-testid="item-count">Item {index + 1} of {sprint.items.length}</p>
          <p data-testid="question">{item.question}</p>
          <p>Seconds left: <span data-testid="countdown">{left}</span></p>
          <p>
            <label>
              Answer <input type="text" autoFocus value={answer} onInput={(e) => setAnswer((e.target as HTMLInputElement).value)} />
            </label>
          </p>
        </form>
      ) : null}
      {last ? (
        <div data-testid="last-result" aria-live="polite">
          <p><strong>{last.outcome === "right" ? "Right" : last.outcome === "wrong" ? "Wrong" : "Time"}</strong></p>
          <p>{last.question}</p>
          <p>Reference value: {last.reference}</p>
          <p>{last.method}</p>
        </div>
      ) : null}
      {done ? (
        <div data-testid="sprint-summary">
          <p>Right: {sum.right} of {sprint.items.length}</p>
          <p>Median time of answered items: {sum.medianMs === null ? "none answered" : `${(sum.medianMs / 1000).toFixed(1)} s`}</p>
          <p><a href="#/interview">Back to interviewer mode</a></p>
        </div>
      ) : null}
    </section>
  );
}

// Interviewer mode screens (spec sections 7 and 9.1). Styled to DESIGN.md by session 3.9f.
import { useEffect, useRef, useState } from "preact/hooks";
import { clock as mmss, type ContentItem } from "../engine/practice";
import {
  STYLE_TABLE, advance, canHint, canSend, clockState, drawSeed, endSession, parseSeed, requestHint, setStage, startSession, stepper, takeTurn,
  type Session, type Style,
} from "../interview/engine";
import { score } from "../scorer";
import type { Attempt, Scorecard, Stage } from "../scorer";
import { STAGES } from "../scorer/types";
import { toScorerItem } from "../engine/practice";
import { FAMILIES, SprintRun } from "./SprintRun";
import { SPRINT_ITEM_S } from "../interview/sprint";
import { ScorecardView } from "./Scorecard";
import { AssumeLine, Figures } from "./assume";
import { mm } from "./mark";
import { CONTENT } from "./content";
import { addAttempt, clearCurrent, loadCurrent, saveCurrent, storageNotice } from "./store";
import { Dictate } from "./Dictate";
import { ClockAnnouncer, interviewerLine } from "./announce";
import { Live, focusHeading, useAnnouncer } from "./Live";

const INTERVIEW_ITEMS = CONTENT.filter((i) => i.type === "case" || i.type === "estimation");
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
  return hash === "#/interview/sprint" ? <SprintPage /> : <InterviewPage />;
}

function Notice() {
  return storageNotice() ? <p class="notice warn" data-testid="storage-notice">Storage is not available. Progress will not be kept after you close this page.</p> : null;
}

/** DESIGN.md 4.7: one line of description for each style, tied to its radio button. */
const STYLE_TEXT: Record<Style, string> = {
  standard: "Candidate-led. No pressure events.",
  "time-pressed": "Candidate-led. May bring a step-away and a time cut.",
  sceptical: "Candidate-led. May bring an interrupt and a challenge.",
  "interviewer-led": "The interviewer asks the questions in order. May end without asking for a recommendation.",
  coach: "Candidate-led. No pressure events. Hints on request.",
};

type Phase = { name: "setup" } | { name: "run" } | { name: "ended"; card: Scorecard | null; attempt: Attempt | null; usedS: number };

function InterviewPage() {
  const [phase, setPhase] = useState<Phase>({ name: "setup" });
  const [session, setSession] = useState<Session | null>(null);
  const [saved, setSaved] = useState(() => loadCurrent());
  const [resumed, setResumed] = useState(false);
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
        <>
          <div class="head"><h1>Interview</h1></div>
          <section class="stack">
            <p>No turn was sent. The attempt was discarded.</p>
            <p><a href="#/interview" onClick={() => setPhase({ name: "setup" })}>Start another</a></p>
          </section>
        </>
      );
    }
    const detail = session ? `${STYLE_TABLE[session.style].label} style, seed ${session.seed}. ${mm(phase.usedS)} used of ${mm(session.limitS)}.` : undefined;
    return (
      <ScorecardView
        card={phase.card}
        kicker="Interview"
        title={item?.title ?? "Interview"}
        {...(detail ? { detail } : {})}
        events={phase.attempt?.events}
        backHref="#/interview"
        backLabel="Back to the list"
        {...(phase.attempt ? { attempt: phase.attempt } : {})}
        {...(phase.attempt && item ? { review: { attempt: phase.attempt, prompt: item.prompt ?? "" } } : {})}
      />
    );
  }

  if (phase.name === "setup") {
    return (
      <>
        <div class="head"><h1>Interview</h1></div>
        <div class="stack-l">
          <Notice />
          <div class="split">
            <div class="side stack-l">
              {saved ? (
                <section class="notice">
                  <p>An attempt was left open on this page.</p>
                  <div class="actions">
                    <button type="button" class="primary" onClick={() => { setSession(saved.session); setBaseS(saved.elapsedS); setRunStart(null); setResumed(true); setPhase({ name: "run" }); }}>Resume</button>
                    <button type="button" onClick={() => { clearCurrent(); setSaved(null); }}>Discard</button>
                  </div>
                </section>
              ) : null}
              <section class="stack">
                <h2>Maths sprint</h2>
                <p>Ten questions, {SPRINT_ITEM_S} seconds each.</p>
                <p><a href="#/interview/sprint">Maths sprint</a></p>
              </section>
            </div>
            <Setup
              onStart={(o) => {
                const it = INTERVIEW_ITEMS.find((i) => i.id === o.itemId)!;
                const s = startSession({ id: `${it.id}-${Date.now().toString(36)}`, item: it, style: o.style, seed: o.seed, pressure: o.pressure });
                setSession(s);
                setBaseS(0);
                setResumed(false);
                setRunStart(Date.now());
                saveCurrent(s, 0);
                setPhase({ name: "run" });
              }}
            />
          </div>
        </div>
      </>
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
      resumed={resumed}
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
        if (!attempt) return setPhase({ name: "ended", card: null, attempt: null, usedS: e });
        const card = score(attempt, toScorerItem(item));
        addAttempt({ id: attempt.id, itemId: item.id, type: "interview", at: Date.now(), detail: { scores: card.scores, style: attempt.style, seed: attempt.seed } });
        setPhase({ name: "ended", card, attempt, usedS: e });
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
    <form class="work form" onSubmit={(e) => { e.preventDefault(); if (seed !== null) onStart({ itemId, style, seed, pressure }); }}>
      <div class="field mid">
        <label for="item">Item</label>
        <select id="item" value={itemId} onChange={(e) => setItemId((e.target as HTMLSelectElement).value)}>
          {INTERVIEW_ITEMS.map((i) => (
            <option key={i.id} value={i.id}>{i.title}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend>Style</legend>
        {STYLES.map((s) => (
          <div class="choice" key={s}>
            <label class="check">
              <input type="radio" name="style" aria-describedby={`style-${s}`} checked={style === s} onChange={() => setStyle(s)} />
              <span>{STYLE_TABLE[s].label}</span>
            </label>
            <p id={`style-${s}`}>{STYLE_TEXT[s]}</p>
          </div>
        ))}
      </fieldset>
      <label class="check">
        <input type="checkbox" checked={pressure} onChange={(e) => setPressure((e.target as HTMLInputElement).checked)} />
        <span>Pressure events</span>
      </label>
      <div class="field short">
        <label for="seed">Seed</label>
        <input id="seed" type="text" inputMode="numeric" aria-describedby={seed === null ? "seed-error" : undefined} value={seedText} onInput={(e) => setSeedText((e.target as HTMLInputElement).value)} />
        {seed === null ? <p class="small flag" id="seed-error">A seed is a whole number from 0 to 4294967295.</p> : null}
      </div>
      <div class="actions"><button type="submit" class="primary" disabled={seed === null}>Start</button></div>
    </form>
  );
}

function Run(props: {
  item: ContentItem;
  session: Session;
  elapsedS: number;
  paused: boolean;
  /** The attempt came back after a reload: its earlier lines are not read out again. */
  resumed: boolean;
  onContinue: () => void;
  onChange: (s: Session) => void;
  onSend: (text: string) => void;
  onEnd: () => void;
}) {
  const { item, session, elapsedS, paused } = props;
  const [text, setText] = useState("");
  const [said, say] = useAnnouncer();
  const c = clockState(session, elapsedS);
  const turnField = useRef<HTMLTextAreaElement>(null);
  const latest = useRef({ elapsedS, limitS: session.limitS });
  latest.current = { elapsedS, limitS: session.limitS };
  const announcer = useRef<ClockAnnouncer | null>(null);
  if (!announcer.current) announcer.current = new ClockAnnouncer(() => latest.current.limitS, () => latest.current.elapsedS * 1000);
  const seen = useRef(props.resumed ? session.turns.length : 0);
  // REQ-195: a new screen starts at its heading
  useEffect(() => { focusHeading(); }, []);
  // REQ-197: one minute left and time up, each once
  useEffect(() => {
    const m = announcer.current?.read();
    if (m) say(m);
  }, [elapsedS]);
  // REQ-197: each new interviewer line
  useEffect(() => {
    for (let i = seen.current; i < session.turns.length; i++) {
      const t = session.turns[i]!;
      if (t.who !== "candidate") say(interviewerLine(t.say));
    }
    seen.current = session.turns.length;
  }, [session.turns.length]);
  const st = stepper(session, item);
  const blocked = !canSend(session, elapsedS);
  const over = c.state === "over";
  const shown = over ? c.overrunS : c.remainingS;
  const late = over || (!paused && shown <= 60);
  const clockClass = paused ? "clock held" : late ? "clock late" : "clock";
  return (
    <>
      <div class="head">
        <h1 class="kicker">Interview</h1>
        <h2 class="title">{item.title}</h2>
        <p class="small">{STYLE_TABLE[session.style].label} style, seed {session.seed}</p>
      </div>
      <div class="stack-l">
        <Notice />
        <div class="split run">
          <div class="side stick stack">
            <div class="timebox">
              <p class={clockClass} data-testid="clock">{mmss(shown)}</p>
              <p class="state">
                {paused ? "Clock paused." : over ? <strong data-testid="over-label">over time</strong> : late ? "less than one minute left" : "left"}
              </p>
            </div>
            <Live messages={said} />
            {paused ? (
              <div data-testid="paused"><button type="button" onClick={props.onContinue}>Continue</button></div>
            ) : null}
            <ol class="stepper" aria-label="Stepper">
              {STAGES.map((s) => {
                const seen = st.seen.includes(s);
                const now = st.current === s;
                return (
                  <li key={s} class={seen ? "seen" : ""} aria-current={now ? "step" : undefined}>
                    <button type="button" onClick={() => props.onChange(setStage(session, s))}>{s}</button>
                    <span class="st">{now ? "now" : seen ? "seen" : "not yet seen"}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div class="work stack-l">
            <ol class="transcript live" data-testid="transcript">
              {session.turns.map((t, i) => {
                const you = t.who === "candidate";
                return (
                  <li key={i} class={you ? "turn you" : "turn"}>
                    <div class="who"><strong>{you ? "You" : "Interviewer"}</strong><time>{mm(t.t)}</time></div>
                    <div class="say">
                      <p>{you ? t.say : <Figures text={t.say} inputs={item.inputs} />}</p>
                      {you ? null : <AssumeLine text={t.say} inputs={item.inputs} short />}
                    </div>
                  </li>
                );
              })}
            </ol>
            <section class="stack">
              {blocked ? <p>The interviewer is away. You can write notes.</p> : null}
              <div class="field">
                <label for="your-turn">Your turn</label>
                <textarea id="your-turn" ref={turnField} rows={4} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
              </div>
              <div class="actions">
                <button type="button" class="primary" disabled={blocked || text.trim() === ""} onClick={() => { props.onSend(text); setText(""); turnField.current?.focus(); }}>Send turn</button>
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
                ) : null}
                <Dictate value={text} onText={setText} />
                <button type="button" class="end" onClick={props.onEnd}>End attempt</button>
              </div>
              {session.hintLog.length > 0 ? (
                <ul class="steps" data-testid="hints">
                  {session.hintLog.map((h, i) => (
                    <li key={i}>{h.stage}: {h.text}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

// ---- maths sprint (REQ-110 to REQ-118): setup here, the run in SprintRun ----

function SprintPage() {
  const groups = [...new Set(FAMILIES.map((f) => f.group))].sort();
  const [seedText, setSeedText] = useState(() => String(drawSeed(Math.random)));
  const [chosen, setChosen] = useState<string[]>(groups);
  const [started, setStarted] = useState<{ seed: number; groups: string[]; id: string } | null>(null);
  const seed = parseSeed(seedText);
  const head = (
    <div class="head">
      <h1 class="kicker">Interview</h1>
      <h2 class="title">Maths sprint</h2>
      <p class="small"><a href="#/interview">Back to interviewer mode</a></p>
    </div>
  );
  if (started) {
    return (
      <>
        {head}
        <SprintRun
          seed={started.seed}
          groups={started.groups}
          id={started.id}
          done={() => <div class="actions"><button type="button" class="primary" onClick={() => { window.location.hash = "#/interview"; }}>Back to interviewer mode</button></div>}
        />
      </>
    );
  }
  return (
    <>
      {head}
      <form class="form" onSubmit={(e) => { e.preventDefault(); if (seed !== null && chosen.length > 0) setStarted({ seed, groups: chosen, id: `sprint-${Date.now().toString(36)}` }); }}>
        <p>Ten questions, {SPRINT_ITEM_S} seconds each.</p>
        <div class="field short">
          <label for="sprint-seed">Seed</label>
          <input id="sprint-seed" type="text" inputMode="numeric" value={seedText} onInput={(e) => setSeedText((e.target as HTMLInputElement).value)} />
        </div>
        <fieldset>
          <legend>Groups</legend>
          {groups.map((g) => (
            <label class="check" key={g}>
              <input type="checkbox" checked={chosen.includes(g)} onChange={(e) => setChosen((e.target as HTMLInputElement).checked ? [...chosen, g] : chosen.filter((x) => x !== g))} />
              <span>{g}</span>
            </label>
          ))}
        </fieldset>
        <div class="actions"><button type="submit" class="primary" disabled={seed === null || chosen.length === 0}>Start sprint</button></div>
      </form>
    </>
  );
}

// One maths sprint run (spec 9.1, REQ-110 to REQ-117). Starts on mount. Used by Interview mode and the diagnostic.
import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { SPRINT_ITEM_S, describeResult, gradeItem, newSprint, record, summarise, type Sprint } from "../interview/sprint";
import type { MathsFamily } from "../maths/sprint";
import { CONTENT } from "./content";
import { addSprint } from "./store";
import { sprintVerdict } from "./announce";
import { Live, focusEl, useAnnouncer, useOnChange } from "./Live";

export const FAMILIES = CONTENT.filter((i) => i.type === "maths") as unknown as MathsFamily[];

export function SprintRun({ seed, groups, id, done: renderDone }: { seed: number; groups?: string[]; id: string; done: (sp: Sprint) => ComponentChildren }) {
  const [sprint, setSprint] = useState<Sprint>(() => newSprint(FAMILIES, seed, groups));
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [last, setLast] = useState<ReturnType<typeof describeResult> | null>(null);
  const [answer, setAnswer] = useState("");
  const [said, say] = useAnnouncer();
  const answerField = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const live = useRef({ sprint, startedAt });
  live.current = { sprint, startedAt };

  const index = sprint.results.length;
  const done = index >= sprint.items.length;

  const finish = (answerText: string | null) => {
    const { sprint: sp, startedAt: t0 } = live.current;
    if (sp.results.length >= sp.items.length) return;
    const it = sp.items[sp.results.length]!;
    const r = gradeItem(it, answerText, Date.now() - t0);
    const next = record(sp, r);
    setSprint(next);
    setLast(describeResult(it, r.outcome));
    say(sprintVerdict(sp.results.length + 1, r.outcome));
    setAnswer("");
    setStartedAt(Date.now());
    setNow(Date.now());
    addSprint({ id, seed: sp.seed, at: Date.now(), results: next.results });
  };

  useEffect(() => {
    if (done) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - live.current.startedAt >= SPRINT_ITEM_S * 1000) finish(null);
    }, 250);
    return () => clearInterval(t);
  }, [done]);

  // REQ-195: focus goes to the next question's answer field, and to the summary at the end
  useOnChange(index, () => { if (done) focusEl(summary.current); else answerField.current?.focus(); });
  // a sprint that starts takes focus to its first answer field, whatever else moved focus when the screen changed
  useEffect(() => { answerField.current?.focus(); }, []);
  const item = sprint.items[index];
  const left = Math.max(0, SPRINT_ITEM_S - Math.floor((now - startedAt) / 1000));
  const sum = summarise(sprint);
  const result = last ? (
    <section class="notice" data-testid="last-result">
      <p class={last.outcome === "right" ? "good" : "flag"}>{last.outcome === "right" ? "Right" : last.outcome === "wrong" ? "Wrong" : "Time"}</p>
      <p>{last.question}</p>
      <p>Reference value: <strong class="num">{last.reference}</strong></p>
      <p class="quiet">{last.method}</p>
    </section>
  ) : null;
  return (
    <div class="split">
      <div class="side stack"><Live messages={said} />{result}</div>
      {!done && item ? (
        <form class="work form" onSubmit={(e) => { e.preventDefault(); finish(answer); }}>
          <div class="stack">
            <p class="small quiet" data-testid="item-count">Item {index + 1} of {sprint.items.length}</p>
            <p class="question" id="sprint-question" data-testid="question">{item.question}</p>
          </div>
          <div>
            <p class="clock" data-testid="countdown">{left}</p>
            <p class="state">seconds left</p>
          </div>
          <div class="field short">
            <label for="sprint-answer">Answer</label>
            <input id="sprint-answer" ref={answerField} type="text" autocomplete="off" autoFocus aria-describedby="sprint-question" value={answer} onInput={(e) => setAnswer((e.target as HTMLInputElement).value)} />
          </div>
          <p class="small quiet">Press Enter to submit.</p>
        </form>
      ) : null}
      {done ? (
        <div class="work stack" data-testid="sprint-summary">
          <p class="question" ref={summary}>Right: {sum.right} of {sprint.items.length}</p>
          <p>Median time of answered items: {sum.medianMs === null ? "none answered" : `${(sum.medianMs / 1000).toFixed(1)} s`}</p>
          {renderDone(sprint)}
        </div>
      ) : null}
    </div>
  );
}

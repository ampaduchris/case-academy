// Recovery of pressure events (spec 7.3, REQ-048). A pure function of the transcript.
import { analyse } from "../scorer/analysis";
import type { Attempt, AttemptEvent, ScorerItem } from "../scorer/types";

export function decideRecoveries(attempt: Attempt, item: ScorerItem): AttemptEvent[] {
  const a = analyse(attempt, item);
  return attempt.events.map((e) => {
    const own = attempt.turns.findIndex((t) => t.who === "interviewer" && t.t >= e.t);
    const nexts = a.infos.filter((x) => x.cand && x.i > own);
    const next = nexts[0];
    let ok = false;
    if (next) {
      const sig = next.det.signals;
      switch (e.type) {
        case "step-away":
          ok = (next.evidence.has("Ask") || next.evidence.has("Build")) && !sig.recommendation;
          break;
        case "time-cut":
          ok = !sig.recommendation && a.skipped.length === 0;
          break;
        case "challenge": {
          const before = a.infos.filter((x) => x.cand && x.i < own).at(-1);
          const prior = before?.figures.at(-1);
          const keeps = prior !== undefined && next.figures.some((f) => f.value === prior.value);
          ok = sig.maths_spoken && (sig.error_recovery || keeps);
          break;
        }
        case "interrupt": {
          const follow = nexts[1];
          const build = (x: typeof next) => x.evidence.has("Build") || x.det.signals.next_step;
          ok = next.words <= 60 && (build(next) || (follow !== undefined && build(follow)));
          break;
        }
        case "skipped-final-ask":
          ok = sig.recommendation;
          break;
      }
    }
    return { type: e.type, t: e.t, recovery: ok ? "recovered" : "not recovered" };
  });
}

// What the polite live region says (REQ-197). A clock is never read out every second: the region hears only
// "one minute left" and "time up", each once. The time source is injected so a test can run a whole clock.

export const SAY = {
  oneMinute: "One minute left.",
  timeUp: "Time up.",
} as const;

/** Reads a clock and says something only when it crosses a line. */
export class ClockAnnouncer {
  private last: number;

  /**
   * @param limit the clock's length in seconds, or a function giving it now (a time cut shortens it)
   * @param now milliseconds the clock has run, from an injected source
   */
  constructor(private readonly limit: number | (() => number), private readonly now: () => number) {
    this.last = this.remaining();
  }

  private remaining(): number {
    const limit = typeof this.limit === "function" ? this.limit() : this.limit;
    return limit - this.now() / 1000;
  }

  /** The message for what happened since the last read, or null. Time up outranks one minute left. */
  read(): string | null {
    const limit = typeof this.limit === "function" ? this.limit() : this.limit;
    const r = this.remaining();
    const before = this.last;
    this.last = r;
    if (before > 0 && r <= 0) return SAY.timeUp;
    if (limit > 60 && before > 60 && r <= 60 && r > 0) return SAY.oneMinute;
    return null;
  }
}

/** An interviewer line, said as the interviewer's. */
export const interviewerLine = (text: string): string => `Interviewer: ${text}`;

/** A sprint verdict. It names the item, so two right answers in a row are two different messages. */
export const sprintVerdict = (item: number, outcome: "right" | "wrong" | "time"): string =>
  `Item ${item}: ${outcome === "time" ? "out of time" : outcome}.`;

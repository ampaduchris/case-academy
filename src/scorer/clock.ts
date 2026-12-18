// The time cut rule (spec 7.3), shared by the engine and the scorer (GATE 3.9-A).
export const CUT_MINUTES = 5;

/** The clock limit after one time cut at time `at`. A cut leaves at least 60 seconds and changes nothing under 60. */
export function limitAfterCut(limitS: number, at: number, minutes: number = CUT_MINUTES): number {
  const rem = limitS - at;
  return rem > 60 ? at + Math.max(60, rem - minutes * 60) : limitS;
}

/** The time the clock reached zero: the planned length with each time-cut event applied in order. */
export function zeroTime(clockS: number, events: { type: string; t: number }[]): number {
  return events
    .filter((e) => e.type === "time-cut")
    .sort((a, b) => a.t - b.t)
    .reduce((limit, e) => limitAfterCut(limit, e.t, CUT_MINUTES), clockS);
}

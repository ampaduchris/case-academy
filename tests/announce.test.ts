import { describe, expect, it } from "vitest";
import { ClockAnnouncer, SAY, interviewerLine, sprintVerdict } from "../src/ui/announce";

/** An injected time source: the test moves it, the announcer only reads it. */
function source(start = 0) {
  let t = start;
  return { now: () => t, set: (n: number) => { t = n; } };
}

/** Read the announcer once a second of clock time, from `fromS` to `toS` elapsed, and collect what it says. */
function run(limitS: number, fromS: number, toS: number, stepS = 1): string[] {
  const time = source(fromS * 1000);
  const a = new ClockAnnouncer(limitS, time.now);
  const said: string[] = [];
  for (let s = fromS; s <= toS; s += stepS) {
    time.set(s * 1000);
    const m = a.read();
    if (m) said.push(m);
  }
  return said;
}

describe("clock announcements", () => {
  it("[REQ-197] a 25 minute clock announces twice over its whole run and 2 minutes past it: one minute left, then time up", () => {
    const said = run(25 * 60, 0, 25 * 60 + 120);
    expect(said).toEqual([SAY.oneMinute, SAY.timeUp]);
  });

  it("[REQ-197] not once a second: 1,620 readings make 2 announcements", () => {
    const said = run(25 * 60, 0, 27 * 60);
    expect(said.length).toBe(2);
  });

  it("[REQ-197] each message is made once, however often the clock is read in the same second", () => {
    const time = source(0);
    const a = new ClockAnnouncer(120, time.now);
    time.set(61_000);
    expect(a.read()).toBe(SAY.oneMinute);
    for (let i = 0; i < 20; i++) expect(a.read()).toBeNull();
    time.set(120_000);
    expect(a.read()).toBe(SAY.timeUp);
    for (let i = 0; i < 20; i++) expect(a.read()).toBeNull();
  });

  it("[REQ-197] a 30 second clock has no one-minute message, only time up", () => {
    expect(run(30, 0, 90)).toEqual([SAY.timeUp]);
  });

  it("[REQ-197] a clock that is read for the first time under a minute does not announce that minute", () => {
    const said = run(25 * 60, 25 * 60 - 40, 25 * 60 + 30);
    expect(said).toEqual([SAY.timeUp]);
  });

  it("[REQ-197] a paused clock (time not moving) says nothing new", () => {
    const time = source(0);
    const a = new ClockAnnouncer(600, time.now);
    time.set(300_000);
    expect(a.read()).toBeNull();
    for (let i = 0; i < 50; i++) expect(a.read()).toBeNull();
  });

  it("[REQ-197] a clock that jumps from well before the minute to past zero says time up only", () => {
    const time = source(0);
    const a = new ClockAnnouncer(600, time.now);
    expect(a.read()).toBeNull();
    time.set(700_000);
    expect(a.read()).toBe(SAY.timeUp);
  });
});

describe("other announcements", () => {
  it("[REQ-197] each interviewer line is announced as the interviewer's words", () => {
    expect(interviewerLine("Raise annual profit.")).toBe("Interviewer: Raise annual profit.");
  });

  it("[REQ-197] each sprint verdict names its item, so two right answers in a row are two different messages", () => {
    const a = sprintVerdict(3, "right");
    const b = sprintVerdict(4, "right");
    expect(a).toBe("Item 3: right.");
    expect(b).toBe("Item 4: right.");
    expect(a).not.toBe(b);
    expect(sprintVerdict(5, "wrong")).toBe("Item 5: wrong.");
    expect(sprintVerdict(6, "time")).toBe("Item 6: out of time.");
  });
});

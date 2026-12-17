import { describe, expect, it } from "vitest";
import { score } from "../src/scorer";
import { toScorerItem } from "../src/engine/practice";
import {
  STYLE_TABLE,
  advance,
  canHint,
  canSend,
  clockState,
  drawSeed,
  endSession,
  parseSeed,
  planEvents,
  requestHint,
  setStage,
  startSession,
  stepper,
  takeTurn,
  type Session,
  type Style,
} from "../src/interview/engine";
import { bike, bread, kayak } from "./interview-helpers";

const say = (s: Session) => s.turns.filter((t) => t.who === "interviewer").map((t) => t.say);
const start = (o: Partial<Parameters<typeof startSession>[0]> & { item?: typeof bike } = {}) =>
  startSession({ id: "a1", item: bike, style: "standard", seed: 1, pressure: false, ...o });

describe("setup", () => {
  it("[REQ-020] a typed seed is accepted, a bad one is not, and a drawn seed is a 32-bit integer", () => {
    expect(parseSeed("42")).toBe(42);
    expect(parseSeed(" 7 ")).toBe(7);
    expect(parseSeed("")).toBeNull();
    expect(parseSeed("-1")).toBeNull();
    expect(parseSeed("4294967296")).toBeNull();
    expect(parseSeed("1.5")).toBeNull();
    expect(drawSeed(() => 0.5)).toBe(2147483648);
  });
  it("[REQ-020] the session records the item, style and pressure choice", () => {
    const s = start({ style: "coach", seed: 9, pressure: true });
    expect([s.itemId, s.style, s.seed, s.pressure]).toEqual(["c-bike-courier", "coach", 9, true]);
  });
});

describe("scheduler", () => {
  it("[REQ-040] fixed seeds give the recorded plans", () => {
    expect(planEvents("time-pressed", 1, true)).toEqual([
      { type: "step-away", durationS: 60 },
      { type: "time-cut", minutes: 5, when: "compute" },
    ]);
    expect(planEvents("time-pressed", 2, true)).toEqual([
      { type: "step-away", durationS: 60 },
      { type: "time-cut", minutes: 5, when: "build" },
    ]);
    expect(planEvents("sceptical", 1, true)).toEqual([{ type: "interrupt" }, { type: "challenge" }]);
    expect(planEvents("interviewer-led", 7, true)).toEqual([{ type: "skipped-final-ask" }]);
    expect(planEvents("interviewer-led", 1, true)).toEqual([]);
  });
  it("[REQ-040] the plan is stored on the session before the first turn", () => {
    expect(start({ style: "time-pressed", seed: 1, pressure: true }).plan).toEqual(planEvents("time-pressed", 1, true));
  });
  it("[REQ-041] with pressure events off the plan is empty", () => {
    for (const style of Object.keys(STYLE_TABLE) as Style[]) for (const seed of [1, 2, 3, 7, 42]) expect(planEvents(style, seed, false)).toEqual([]);
  });
});

describe("styles", () => {
  it("[REQ-049] the table matches section 7.4", () => {
    expect(STYLE_TABLE.standard).toMatchObject({ format: "candidate-led", events: [], hints: false });
    expect(STYLE_TABLE["time-pressed"]).toMatchObject({ format: "candidate-led", events: [["step-away", 0.9], ["time-cut", 0.8]], hints: false });
    expect(STYLE_TABLE.sceptical).toMatchObject({ format: "candidate-led", events: [["interrupt", 0.9], ["challenge", 0.9]], hints: false });
    expect(STYLE_TABLE["interviewer-led"]).toMatchObject({ format: "interviewer-led", events: [["skipped-final-ask", 0.4]], hints: false });
    expect(STYLE_TABLE.coach).toMatchObject({ format: "candidate-led", events: [], hints: true });
  });
  it("[REQ-049] the interviewer-led style asks the scripted questions in order, one after each candidate turn, and unlocks no data unasked", () => {
    let s = start({ style: "interviewer-led" });
    expect(say(s)).toEqual([bike.prompt]);
    const asked: string[] = [];
    for (let k = 0; k < 5; k++) {
      const before = say(s).length;
      s = takeTurn(s, bike, "I will think about it.", 20 + k * 20);
      asked.push(...say(s).slice(before));
    }
    expect(asked).toEqual(bike.scripted);
    expect(s.unlocked).toEqual([]);
  });
});

describe("hints", () => {
  it("[REQ-035] Coach offers the next hint for the stage and logs it; other styles offer none", () => {
    let s = start({ item: kayak, style: "coach" });
    expect(canHint(s)).toBe(true);
    let r = requestHint(s, kayak, "Build");
    expect(r.hint).toBe("Split profit into revenue and cost.");
    r = requestHint(r.session, kayak, "Build");
    expect(r.hint).toBe("Split revenue into hours and price.");
    expect(requestHint(r.session, kayak, "Build").hint).toBeNull();
    expect(r.session.hints).toEqual({ Build: 2 });
    s = start({ item: kayak, style: "standard" });
    expect(canHint(s)).toBe(false);
    expect(() => requestHint(s, kayak, "Build")).toThrow();
  });
});

describe("brainstorm", () => {
  const kdata = (s: Session, t: number, text: string) => takeTurn(s, kayak, text, t);
  it("[REQ-036] asked at the first interviewer turn after the reply to the second unlocked item", () => {
    let s = start({ item: kayak });
    s = kdata(s, 20, "Can I see the volume and the price?");
    expect(s.unlocked).toEqual(["d-volume", "d-price"]);
    expect(say(s)).not.toContain(kayak.brainstorm);
    s = kdata(s, 40, "Volume is up ten percent.");
    expect(say(s)).toContain(kayak.brainstorm);
    expect(s.flags.brainstorm).toBe(true);
  });
  it("[REQ-036] asked when 55% of the clock has passed", () => {
    let s = start({ item: kayak });
    s = kdata(s, 800, "I will look at the structure first.");
    expect(say(s)).not.toContain(kayak.brainstorm);
    s = kdata(s, 830, "Revenue is hours times price.");
    expect(say(s)).toContain(kayak.brainstorm);
  });
  it("[REQ-036] not asked when the candidate has already listed three ideas unprompted", () => {
    let s = start({ item: kayak });
    s = kdata(s, 20, "Ideas to raise rentals: first lower the price, second add evening slots, third run a loyalty scheme.");
    expect(s.flags.brainstorm).toBe(true);
    s = kdata(s, 900, "Revenue is hours times price.");
    expect(say(s)).not.toContain(kayak.brainstorm);
  });
});

describe("events", () => {
  it("[REQ-042] step-away: the line follows the prompt, turns are blocked for the duration, the clock runs, then Where are we", () => {
    let s = start({ plan: [{ type: "step-away", durationS: 60 }] });
    expect(say(s)).toEqual([bike.prompt, "Sorry, give me a minute."]);
    expect(canSend(s, 30)).toBe(false);
    expect(() => takeTurn(s, bike, "Hello", 30)).toThrow();
    expect(clockState(s, 30).remainingS).toBe(1470);
    expect(canSend(s, 61)).toBe(true);
    s = advance(s, 61);
    expect(say(s).at(-1)).toBe("Where are we?");
    expect(s.events[0]).toMatchObject({ type: "step-away", t: 1 });
  });
  it("[REQ-043] time cut: the line, and remaining time falls by five minutes but never below 60 seconds", () => {
    let s = start({ plan: [{ type: "time-cut", minutes: 5, when: "build" }] });
    s = takeTurn(s, bike, "What is the objective of the second depot?", 1199);
    expect(say(s)).toContain("We have five minutes less than I thought.");
    expect(s.events[0]!.t).toBe(1200);
    expect(clockState(s, 1200).remainingS).toBe(60);
  });
  it("[REQ-043] time cut at 600 seconds remaining leaves 300", () => {
    let s = start({ plan: [{ type: "time-cut", minutes: 5, when: "build" }] });
    s = takeTurn(s, bike, "What is the objective of the second depot?", 899);
    expect(clockState(s, 900).remainingS).toBe(300);
  });
  it("[REQ-043] mid-Compute cut fires once two data items are unlocked, else on the fifth turn", () => {
    let s = start({ plan: [{ type: "time-cut", minutes: 5, when: "compute" }] });
    s = takeTurn(s, bike, "Can I see the deliveries and the rent?", 30);
    expect(s.unlocked.length).toBe(2);
    expect(say(s)).toContain("We have five minutes less than I thought.");
    let q = start({ plan: [{ type: "time-cut", minutes: 5, when: "compute" }] });
    for (let k = 1; k <= 4; k++) q = takeTurn(q, bike, "I am thinking about it.", k * 20);
    expect(q.events.length).toBe(0);
    q = takeTurn(q, bike, "I am thinking about it.", 100);
    expect(q.events.length).toBe(1);
  });
  it("[REQ-044] challenge: the same line on a correct and a wrong figure", () => {
    const run = (said: string) => takeTurn(start({ plan: [{ type: "challenge" }] }), bike, said, 40);
    const right = run("The equation is new deliveries times contribution. 6.50 minus 4.20 is 2.30.");
    const wrong = run("The equation is new deliveries times contribution. 6.50 minus 4.20 is 3.30.");
    expect(say(right).at(-1)).toBe("Are you sure about that number?");
    expect(say(wrong).at(-1)).toBe(say(right).at(-1));
    expect(right.events.length + wrong.events.length).toBe(2);
  });
  it("[REQ-044] challenge waits for a structure or the third turn", () => {
    let s = start({ plan: [{ type: "challenge" }] });
    s = takeTurn(s, bike, "6.50 minus 4.20 is 2.30.", 20);
    expect(s.events.length).toBe(0);
    s = takeTurn(s, bike, "I will carry on.", 40);
    expect(s.events.length).toBe(0);
    s = takeTurn(s, bike, "I will carry on.", 60);
    expect(s.events.length).toBe(1);
  });
  it("[REQ-045] interrupt: on the first turn with a structure, or on the third turn", () => {
    let s = start({ plan: [{ type: "interrupt" }] });
    s = takeTurn(s, bike, "The equation is new deliveries times contribution minus rent.", 20);
    expect(say(s).at(-1)).toBe(bike.interrupt);
    let q = start({ plan: [{ type: "interrupt" }] });
    q = takeTurn(q, bike, "Hmm.", 20);
    q = takeTurn(q, bike, "Hmm.", 40);
    expect(q.events.length).toBe(0);
    q = takeTurn(q, bike, "Hmm.", 60);
    expect(say(q).at(-1)).toBe(bike.interrupt);
  });
  it("[REQ-046] skipped final ask: sign-off instead of the last question, and one closing turn is still accepted", () => {
    let s = start({ style: "interviewer-led", plan: [{ type: "skipped-final-ask" }] });
    for (let k = 1; k <= 5; k++) s = takeTurn(s, bike, "I will think about it.", k * 20);
    expect(say(s).at(-1)).toBe("That is all I have. Thank you for your time.");
    expect(say(s)).not.toContain(bike.scripted![4]);
    expect(s.events[0]!.type).toBe("skipped-final-ask");
    s = takeTurn(s, bike, "I recommend opening, because the net is positive.", 140);
    expect(s.turns.at(-1)!.who).toBe("candidate");
  });
  it("[REQ-047] two eligible events fire on separate turns", () => {
    let s = start({ plan: [{ type: "interrupt" }, { type: "challenge" }] });
    s = takeTurn(s, bike, "The equation is new deliveries times contribution. 6.50 minus 4.20 is 2.30.", 20);
    expect(s.events.map((e) => e.type)).toEqual(["interrupt"]);
    s = takeTurn(s, bike, "Carrying on.", 40);
    expect(s.events.map((e) => e.type)).toEqual(["interrupt", "challenge"]);
  });
  it("[REQ-047] no event fires after the recommendation", () => {
    let s = start({ plan: [{ type: "challenge" }] });
    s = takeTurn(s, bike, "I recommend opening the depot, because the net is about £1,070 a month. The risk is the shift.", 20);
    s = takeTurn(s, bike, "6.50 minus 4.20 is 2.30.", 40);
    s = takeTurn(s, bike, "Again.", 60);
    expect(s.events.length).toBe(0);
  });
  it("[REQ-037] an extension question follows a recommendation with three minutes left", () => {
    let s = start({ item: kayak });
    s = takeTurn(s, kayak, "I recommend a cheaper bundle, because it fills the boats. The risk is the margin.", 100);
    expect(say(s)).toContain(kayak.extensions![0]);
  });
});

describe("clock", () => {
  it("[REQ-022] the default clock is 25 minutes for a case and 8 for an estimation, and the item may set its own", () => {
    expect(start().clockS).toBe(1500);
    expect(start({ item: bread }).clockS).toBe(480);
    expect(start({ item: { ...bike, clockS: 600 } }).clockS).toBe(600);
    expect(start({ item: { ...bike, clockS: undefined } }).clockS).toBe(1500);
  });
  it("[REQ-023] at zero the attempt does not end: state is over, and overrun counts up", () => {
    const s = start();
    expect(clockState(s, 1499)).toEqual({ state: "running", remainingS: 1, overrunS: 0 });
    expect(clockState(s, 1500)).toMatchObject({ state: "over", overrunS: 0 });
    expect(clockState(s, 1530)).toMatchObject({ state: "over", overrunS: 30 });
    const ended = endSession(takeTurn(s, bike, "I recommend opening.", 1530), bike, 1530)!;
    expect(ended.overrunS).toBe(30);
  });
});

describe("stepper", () => {
  it("[REQ-024] a first turn with only numbers moves the stepper to Compute and marks Ask and Build as not yet seen", () => {
    const s = takeTurn(start(), bike, "48 times 26 times 2.30 is 2870.", 20);
    const st = stepper(s, bike);
    expect(st.current).toBe("Compute");
    expect(st.seen).toEqual(["Compute"]);
  });
  it("[REQ-024] the candidate may move the stepper by hand, and a manual stage never blocks a turn", () => {
    let s = takeTurn(start(), bike, "48 times 26 times 2.30 is 2870.", 20);
    s = setStage(s, "Ask");
    expect(stepper(s, bike).current).toBe("Ask");
    expect(canSend(s, 30)).toBe(true);
  });
});

describe("turns and end", () => {
  it("[REQ-025] each candidate turn is stored with its start time and cannot be edited afterwards", () => {
    const s = takeTurn(start(), bike, "What is the objective?", 25);
    expect(s.turns.filter((t) => t.who === "candidate")).toEqual([{ who: "candidate", t: 25, say: "What is the objective?" }]);
    expect(Object.isFrozen(s.turns[1])).toBe(true);
  });
  it("[REQ-026] an attempt ended with no candidate turn is discarded", () => {
    expect(endSession(start(), bike, 50)).toBeNull();
  });
  it("[REQ-026] an ended attempt is a valid attempt that scores", () => {
    let s = takeTurn(start(), bike, "What is the objective, and which area is it?", 20);
    s = takeTurn(s, bike, "The equation is new deliveries times contribution minus rent. I recommend opening, because it pays back.", 60);
    const a = endSession(s, bike, 90)!;
    expect(a).toMatchObject({ schema: 1, mode: "interview", kind: "business", format: "candidate-led", itemId: "c-bike-courier", input: "typed" });
    expect(score(a, toScorerItem(bike)).scores.ask).not.toBeUndefined();
  });
});

describe("determinism", () => {
  const scripts: [Style, number, string[]][] = [
    ["time-pressed", 1, ["What is the objective of the second depot?", "Can I see the deliveries and the rent?", "The equation is new deliveries times contribution minus rent.", "6.50 minus 4.20 is 2.30.", "I recommend opening, because it pays back."]],
    ["sceptical", 3, ["The equation is new deliveries times contribution. 6.50 minus 4.20 is 2.30.", "Carrying on with the rent.", "I recommend opening, because it pays back."]],
    ["interviewer-led", 7, ["Hello.", "Let me think.", "Can I see the days?", "More thought.", "A last thought.", "I recommend opening."]],
  ];
  it("[REQ-021] the same item, style, seed and turns give the same attempt twice", () => {
    for (const [style, seed, turns] of scripts) {
      const play = () => {
        let s = startSession({ id: "x", item: bike, style, seed, pressure: true });
        let t = 0;
        for (const say of turns) {
          t += 70;
          s = advance(s, t);
          s = takeTurn(s, bike, say, t);
        }
        return endSession(s, bike, t + 10)!;
      };
      expect(play()).toEqual(play());
      expect(JSON.parse(JSON.stringify(play()))).toEqual(play());
    }
  });
});

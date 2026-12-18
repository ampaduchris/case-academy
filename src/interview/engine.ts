// Interviewer mode engine (spec section 7). The interviewer is code: every line comes from the content
// or from the fixed lines below. All functions are pure; the page passes the elapsed time in seconds.
import type { ContentItem } from "../engine/practice";
import { toScorerItem } from "../engine/practice";
import { rng } from "../maths/sprint";
import { analyse } from "../scorer/analysis";
import { CUT_MINUTES, limitAfterCut } from "../scorer/clock";
import { detect } from "../scorer/signals";
import { STAGES, type Attempt, type Stage, type Turn } from "../scorer/types";
import { isRequest, matchTopics, requestData } from "./match";
import { decideRecoveries } from "./recovery";

export type EventType = "step-away" | "time-cut" | "challenge" | "interrupt" | "skipped-final-ask";
export type Style = "standard" | "time-pressed" | "sceptical" | "interviewer-led" | "coach";

export interface StyleSpec {
  label: string;
  format: "candidate-led" | "interviewer-led";
  events: [EventType, number][];
  hints: boolean;
}

/** Spec 7.4. */
export const STYLE_TABLE: Record<Style, StyleSpec> = {
  standard: { label: "Standard", format: "candidate-led", events: [], hints: false },
  "time-pressed": { label: "Time-pressed", format: "candidate-led", events: [["step-away", 0.9], ["time-cut", 0.8]], hints: false },
  sceptical: { label: "Sceptical", format: "candidate-led", events: [["interrupt", 0.9], ["challenge", 0.9]], hints: false },
  "interviewer-led": { label: "Interviewer-led", format: "interviewer-led", events: [["skipped-final-ask", 0.4]], hints: false },
  coach: { label: "Coach", format: "candidate-led", events: [], hints: true },
};

export const LINES = {
  stepAway: "Sorry, give me a minute.",
  back: "Where are we?",
  timeCut: "We have five minutes less than I thought.",
  challenge: "Are you sure about that number?",
  signOff: "That is all I have. Thank you for your time.",
} as const;

export interface PlannedEvent {
  type: EventType;
  durationS?: number;
  minutes?: number;
  when?: "build" | "compute";
}

export interface FiredEvent { type: EventType; t: number }

export interface Session {
  id: string;
  itemId: string;
  kind: "estimation" | "business";
  style: Style;
  seed: number;
  pressure: boolean;
  plan: PlannedEvent[];
  clockS: number;
  limitS: number;
  turns: Turn[];
  events: FiredEvent[];
  fired: number[];
  unlocked: string[];
  answered: string[];
  hints: Partial<Record<Stage, number>>;
  hintLog: { stage: Stage; text: string }[];
  flags: { brainstorm: boolean; gaveUp: boolean };
  stepAway: { untilS: number; returned: boolean } | null;
  scriptedAsked: number;
  extUsed: number;
  secondUnlockAt: number | null;
  manualStage: Stage | null;
  recommended: boolean;
  computedSeen: boolean;
  structureSeen: boolean;
  candCount: number;
}

// ---- setup (REQ-020) ----

export function parseSeed(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n <= 4294967295 ? n : null;
}
export const drawSeed = (rand: () => number): number => Math.floor(rand() * 4294967296);

// ---- scheduler (REQ-040, REQ-041) ----

export function planEvents(style: Style, seed: number, pressure: boolean): PlannedEvent[] {
  if (!pressure) return [];
  const rand = rng(seed);
  const plan: PlannedEvent[] = [];
  for (const [type, p] of STYLE_TABLE[style].events) {
    if (rand() >= p) continue;
    if (type === "step-away") plan.push({ type, durationS: 60 });
    else if (type === "time-cut") plan.push({ type, minutes: 5, when: rand() < 0.5 ? "build" : "compute" });
    else plan.push({ type });
  }
  return plan;
}

// ---- helpers ----

const fork = (s: Session): Session => {
  const n = structuredClone(s);
  n.turns = n.turns.map((t) => Object.freeze({ ...t }));
  return n;
};
const say = (s: Session, text: string, t: number) => void s.turns.push(Object.freeze({ who: "interviewer" as const, t, say: text }));

export const defaultClockS = (item: ContentItem): number => item.clockS ?? (item.type === "estimation" ? 480 : 1500);

export function startSession(o: { id: string; item: ContentItem; style: Style; seed: number; pressure: boolean; plan?: PlannedEvent[] }): Session {
  const { item } = o;
  const plan = o.plan ?? planEvents(o.style, o.seed, o.pressure);
  const clockS = defaultClockS(item);
  const s: Session = {
    id: o.id, itemId: item.id, kind: item.type === "estimation" ? "estimation" : "business", style: o.style, seed: o.seed, pressure: o.pressure,
    plan, clockS, limitS: clockS, turns: [], events: [], fired: [], unlocked: [], answered: [], hints: {}, hintLog: [],
    flags: { brainstorm: false, gaveUp: false }, stepAway: null, scriptedAsked: 0, extUsed: 0, secondUnlockAt: null,
    manualStage: null, recommended: false, computedSeen: false, structureSeen: false, candCount: 0,
  };
  say(s, item.prompt ?? "", 0);
  const i = plan.findIndex((e) => e.type === "step-away");
  if (i >= 0) {
    const dur = plan[i]!.durationS ?? 60;
    say(s, LINES.stepAway, 1);
    s.events.push({ type: "step-away", t: 1 });
    s.fired.push(i);
    s.stepAway = { untilS: 1 + dur, returned: false };
  }
  return fork(s);
}

export const canSend = (s: Session, t: number): boolean => !(s.stepAway && t < s.stepAway.untilS);

/** REQ-042: when the step-away has run its course the interviewer asks where we are. */
export function advance(s: Session, t: number): Session {
  if (!s.stepAway || s.stepAway.returned || t < s.stepAway.untilS) return s;
  const n = fork(s);
  say(n, LINES.back, n.stepAway!.untilS);
  n.stepAway!.returned = true;
  return n;
}

export interface ClockState { state: "running" | "over"; remainingS: number; overrunS: number }

/** REQ-022, REQ-023. */
export function clockState(s: Session, t: number): ClockState {
  const remaining = s.limitS - t;
  if (remaining > 0) return { state: "running", remainingS: remaining, overrunS: 0 };
  return { state: "over", remainingS: 0, overrunS: Math.max(0, Math.floor(t) - s.limitS) };
}

export const draft = (s: Session, item: ContentItem): Attempt => ({
  schema: 1, id: s.id, kind: s.kind, format: STYLE_TABLE[s.style].format, mode: "interview", itemId: s.itemId, style: s.style, seed: s.seed,
  clockS: s.clockS, overrunS: 0, input: "typed", turns: s.turns.map((t) => ({ ...t })),
  events: s.events.map((e) => ({ type: e.type, t: e.t, recovery: "not recovered" as const })), hints: { ...s.hints },
  unlocked: [...s.unlocked], flags: { ...s.flags },
});

// ---- stepper (REQ-024) ----

export function stepper(s: Session, item: ContentItem): { current: Stage | null; seen: Stage[] } {
  const a = analyse(draft(s, item), toScorerItem(item));
  const seen = STAGES.filter((st) => a.evidenceTurns[st].length > 0);
  return { current: s.manualStage ?? seen.at(-1) ?? null, seen: [...seen] };
}
export const setStage = (s: Session, stage: Stage): Session => ({ ...fork(s), manualStage: stage });

// ---- hints (REQ-035) ----

export const canHint = (s: Session): boolean => STYLE_TABLE[s.style].hints;

export function requestHint(s: Session, item: ContentItem, stage: Stage): { session: Session; hint: string | null } {
  if (!canHint(s)) throw new Error("hints are offered in the Coach style only");
  const list = item.hints?.[stage] ?? [];
  const used = s.hints[stage] ?? 0;
  if (used >= list.length) return { session: s, hint: null };
  const n = fork(s);
  n.hints[stage] = used + 1;
  n.hintLog.push({ stage, text: list[used]! });
  return { session: n, hint: list[used]! };
}

// ---- turns ----

const IDEA_LIST = /\b(first|firstly|1[.)])\b[\s\S]*\b(second|secondly|2[.)])\b[\s\S]*\b(third|thirdly|3[.)])\b/i;
const IDEA_CUE = /\b(ideas?|options?|levers?|ways?)\b[^.?!]*:[^.?!]*,[^.?!]*,/i;
const unpromptedList = (text: string): boolean => IDEA_LIST.test(text) || IDEA_CUE.test(text);

export function takeTurn(s0: Session, item: ContentItem, text: string, t0: number): Session {
  const text1 = text.trim();
  if (!text1) throw new Error("an empty turn cannot be sent");
  const t1 = Math.floor(t0);
  let s = advance(s0, t1);
  if (!canSend(s, t1)) throw new Error("turns are blocked during a step-away");
  s = fork(s);
  // turn times strictly increase, so that an event and the turn it follows can never share a time
  const t = Math.max(Math.floor(t0), (s.turns.at(-1)?.t ?? -1) + 1);
  const scorerItem = toScorerItem(item);
  const prev = s.turns.at(-1);
  s.turns.push(Object.freeze({ who: "candidate" as const, t, say: text1 }));
  s.candCount++;
  s.manualStage = null;
  const idx = s.turns.length - 1;
  const det = detect(text1, { item: scorerItem, prev: prev?.who === "interviewer" ? prev.say : undefined });
  const info = analyse(draft(s, item), scorerItem).infos[idx]!;
  const at = t + 1;
  const wasRecommended = s.recommended;
  const out: string[] = [];

  // clarifications and data (REQ-030 to REQ-038)
  const topicIds = matchTopics(text1, item.topics ?? [], s.answered);
  for (const id of topicIds) out.push(item.topics!.find((x) => x.id === id)!.answer);
  s.answered.push(...topicIds);
  if (s.kind === "business" && item.data?.length) {
    const r = requestData(text1, item.data, s.unlocked);
    for (const id of r.unlock) out.push(item.data.find((d) => d.id === id)!.text);
    s.unlocked.push(...r.unlock);
    if (r.line && !(topicIds.length > 0 && isRequest(text1) && r.unlock.length === 0)) out.push(r.line);
    if (s.unlocked.length >= 2 && s.secondUnlockAt === null) s.secondUnlockAt = s.candCount;
  }
  if (det.signals.recommendation) s.recommended = true;
  if (det.signals.structure) s.structureSeen = true;
  if (info.computing) s.computedSeen = true;
  if (item.brainstorm && !s.flags.brainstorm && unpromptedList(text1)) s.flags.brainstorm = true;

  // at most one event, none after a recommendation (REQ-047)
  let eventLine: string | null = null;
  const lastScripted = STYLE_TABLE[s.style].format === "interviewer-led" && s.scriptedAsked === (item.scripted?.length ?? 0) - 1;
  if (!s.recommended && !wasRecommended) {
    for (let i = 0; i < s.plan.length && eventLine === null; i++) {
      if (s.fired.includes(i)) continue;
      const ev = s.plan[i]!;
      let due = false;
      if (ev.type === "time-cut") {
        due = ev.when === "compute" ? s.unlocked.length >= 2 || s.candCount >= 5 : info.evidence.has("Ask") || info.evidence.has("Build") || s.candCount >= 2;
        if (due) {
          s.limitS = limitAfterCut(s.limitS, at, ev.minutes ?? CUT_MINUTES);
          eventLine = LINES.timeCut;
        }
      } else if (ev.type === "challenge") {
        due = s.computedSeen && (s.structureSeen || s.candCount >= 3);
        if (due) eventLine = LINES.challenge;
      } else if (ev.type === "interrupt") {
        due = (det.signals.structure || s.candCount >= 3) && Boolean(item.interrupt);
        if (due) eventLine = item.interrupt!;
      } else if (ev.type === "skipped-final-ask") {
        due = lastScripted;
        if (due) {
          eventLine = LINES.signOff;
          s.scriptedAsked = item.scripted!.length;
        }
      }
      if (eventLine !== null) {
        s.fired.push(i);
        s.events.push({ type: ev.type, t: at });
      }
    }
  }
  if (eventLine !== null) out.push(eventLine);

  // one further question at most: brainstorm, then scripted, then extension
  if (eventLine === null) {
    const elapsedPast = t >= 0.55 * s.clockS;
    const due = s.secondUnlockAt !== null && s.candCount > s.secondUnlockAt;
    if (item.brainstorm && !s.flags.brainstorm && (due || elapsedPast)) {
      out.push(item.brainstorm);
      s.flags.brainstorm = true;
    } else if (STYLE_TABLE[s.style].format === "interviewer-led" && item.scripted && s.scriptedAsked < item.scripted.length) {
      out.push(item.scripted[s.scriptedAsked]!);
      s.scriptedAsked++;
    } else if (det.signals.recommendation && !wasRecommended && item.extensions && s.extUsed < item.extensions.length && s.limitS - at >= (s.kind === "estimation" ? 120 : 180)) {
      out.push(item.extensions[s.extUsed]!);
      s.extUsed++;
    }
  }
  for (const line of out) say(s, line, at);
  return s;
}

// ---- end (REQ-026) ----

/** The scorable attempt, or null when the candidate sent no turn. */
export function endSession(s: Session, item: ContentItem, t: number): Attempt | null {
  if (!s.turns.some((x) => x.who === "candidate")) return null;
  const a = draft(s, item);
  a.overrunS = clockState(s, t).overrunS;
  a.events = decideRecoveries(a, toScorerItem(item));
  return a;
}

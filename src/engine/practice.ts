// Practice mode logic (spec section 6). Pure: no document, storage, time or network (REQ-202).
import { STAGES } from "../scorer/types";
import type { Attempt, ScorerItem, Stage, Turn } from "../scorer/types";

export type StageAnswers = Partial<Record<Stage, string>>;
export type PracticeType = "case" | "estimation" | "chart" | "audio";

export interface Topic { id: string; terms: string[]; answer: string }
export interface DataItem { id: string; keywords: string[]; need?: number; text: string }
export interface Step { id: string; label?: string; formula?: string; expected?: number }
export interface Input { id: string; value: number; unit?: string; anchor?: string; assumption?: boolean }
export interface Depth { equation: string; steps: Step[] }

export interface ContentItem {
  id: string;
  type: string;
  title: string;
  prompt?: string;
  clockS?: number;
  topics?: Topic[];
  data?: DataItem[];
  steps?: Step[];
  key?: Record<string, string>;
  interrupt?: string;
  brainstorm?: string;
  extensions?: string[];
  hints?: Partial<Record<Stage, string[]>>;
  scripted?: string[];
  interviewerLed?: boolean;
  reference?: { formula: string; expected: number };
  tolerance?: number;
  check?: { method: string; formula: string; expected: number };
  sensitive?: string;
  depths?: { quick: Depth; full: Depth };
  chart?: { kind: "bar" | "line"; unit: string; x: string[]; series: { name: string; values: number[] }[] };
  assumption?: boolean;
  anchor?: string;
  inputs?: Input[];
  insights?: { id: string; text: string }[];
  chapters?: { title: string; script: string }[];
}

export const GROUP_ORDER: readonly PracticeType[] = ["case", "estimation", "chart", "audio"];

export interface PracticeRow { id: string; title: string; attempts: number }
export interface PracticeGroup { type: PracticeType; items: PracticeRow[] }

/** REQ-010: every practice item, grouped by type in a fixed order, with its stored attempt count. */
export function groupPractice(items: ContentItem[], counts: Record<string, number>): PracticeGroup[] {
  return GROUP_ORDER.map((type) => ({
    type,
    items: items.filter((i) => i.type === type).map((i) => ({ id: i.id, title: i.title, attempts: counts[i.id] ?? 0 })),
  }));
}

export function countAttempts(attempts: { itemId: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of attempts) out[a.itemId] = (out[a.itemId] ?? 0) + 1;
  return out;
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

/** REQ-011: the worked key for a stage needs an answer of at least one word. */
export function canShowKey(answer: string): boolean {
  return wordCount(answer) >= 1;
}

export const DEPTHS = [
  { id: "quick", seconds: 30, label: "30 seconds" },
  { id: "full", seconds: 180, label: "3 minutes" },
] as const;
export type DepthId = (typeof DEPTHS)[number]["id"];

export function depthOf(id: DepthId) {
  return DEPTHS.find((d) => d.id === id)!;
}

/** REQ-016: the reference and the tree appear only after a submission or an explicit give-up. */
export function canReveal(s: { submitted: boolean; gaveUp: boolean }): boolean {
  return s.submitted || s.gaveUp;
}

/** REQ-017: ticks divided by expected insights; 0 when there are none. */
export function chartScore(ticks: boolean[]): number {
  return ticks.length === 0 ? 0 : ticks.filter(Boolean).length / ticks.length;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** The part of a case or estimation that the scorer reads. */
export function toScorerItem(item: ContentItem, depth: DepthId = "full"): ScorerItem {
  const base = {
    id: item.id,
    prompt: item.prompt ?? "",
    clockS: item.clockS ?? 0,
    topics: item.topics ?? [],
    data: item.data ?? [],
    interrupt: item.interrupt ?? null,
  };
  if (item.type === "estimation") {
    return {
      ...base,
      kind: "estimation",
      steps: item.depths?.[depth].steps ?? [],
      reference: item.reference?.expected ?? null,
      tolerance: item.tolerance ?? null,
    };
  }
  return { ...base, kind: "business", steps: item.steps ?? [], scripted: item.scripted ?? [] };
}

export interface BuildInput {
  id: string;
  item: ContentItem;
  answers: StageAnswers;
  gaveUp?: boolean;
  depth?: DepthId;
}

/** Seconds between practice turns. Practice is untimed, so turn times only fix the order. */
export const TURN_GAP_S = 30;

/** REQ-013: one candidate turn per answered stage, in stage order. An empty stage has no turn. */
export function buildPracticeAttempt(input: BuildInput): Attempt {
  const { item, answers } = input;
  const turns: Turn[] = [];
  for (const stage of STAGES) {
    const say = (answers[stage] ?? "").trim();
    if (wordCount(say) === 0) continue;
    turns.push({ who: "candidate", t: (turns.length + 1) * TURN_GAP_S, say, stage });
  }
  const estimation = item.type === "estimation";
  return {
    schema: 1,
    id: input.id,
    kind: estimation ? "estimation" : "business",
    format: "candidate-led",
    mode: "practice",
    itemId: item.id,
    style: null,
    seed: null,
    clockS: estimation ? depthOf(input.depth ?? "full").seconds : (item.clockS ?? 0),
    overrunS: 0,
    input: "typed",
    turns,
    events: [],
    hints: {},
    unlocked: [],
    flags: { brainstorm: false, gaveUp: input.gaveUp === true },
  };
}

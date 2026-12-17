// Scorer types (spec sections 4, 8.1 and 8.6).
export type Dimension = "ask" | "build" | "drive" | "compute" | "check" | "insight" | "create" | "conclude" | "presence";
export type Stage = "Ask" | "Build" | "Compute" | "Check" | "Conclude";

export const DIMENSIONS: readonly Dimension[] = ["ask", "build", "drive", "compute", "check", "insight", "create", "conclude", "presence"];
export const STAGES: readonly Stage[] = ["Ask", "Build", "Compute", "Check", "Conclude"];
export const STAGE_DIMENSION: Record<Stage, Dimension> = { Ask: "ask", Build: "build", Compute: "compute", Check: "check", Conclude: "conclude" };

export interface Turn {
  who: "interviewer" | "candidate";
  t: number;
  say: string;
  stage?: Stage;
  durS?: number;
}

export interface AttemptEvent {
  type: string;
  t: number;
  recovery: "recovered" | "not recovered";
}

export interface Attempt {
  schema: 1;
  id: string;
  kind: "estimation" | "business";
  format: "candidate-led" | "interviewer-led";
  mode: "practice" | "interview";
  itemId: string;
  style: string | null;
  seed: number | null;
  clockS: number;
  overrunS: number;
  input: "typed" | "dictated" | "mixed";
  turns: Turn[];
  events: AttemptEvent[];
  hints: Partial<Record<Stage, number>>;
  unlocked: string[];
  flags: { brainstorm: boolean; gaveUp: boolean };
}

/** The part of a content item that the scorer reads. */
export interface ScorerItem {
  id: string;
  kind: "estimation" | "business";
  prompt: string;
  clockS: number;
  topics: { id: string; terms: string[]; answer: string }[];
  data: { id: string; keywords: string[]; need?: number; text: string }[];
  steps?: { id: string; expected?: number; cues?: string[] }[];
  reference?: number | null;
  tolerance?: number | null;
  brainstorm?: string | null;
  interrupt?: string | null;
  scripted?: string[];
}

export type Scores = Record<Dimension, number | null>;

export interface Evidence {
  t: number;
  quote: string;
  signal: string;
}

export interface Scorecard {
  schema: 1;
  attemptId: string;
  scorerVersion: string;
  lexiconVersion: string;
  scores: Scores;
  rules: Partial<Record<Dimension, { rule: string; caps: string[]; evidence: Evidence[]; note?: string }>>;
  skipped: Stage[];
  events: AttemptEvent[];
  fixes: [string, string, string];
  notes: string[];
}

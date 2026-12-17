// Attempt validation (spec REQ-050). The first invalid field, in schema order, is named.
import type { Attempt } from "./types";

export class ScoreError extends Error {
  readonly field: string;
  constructor(field: string, message: string) {
    super(`invalid attempt: ${field}: ${message}`);
    this.name = "ScoreError";
    this.field = field;
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);
const isStr = (x: unknown): x is string => typeof x === "string";
const STAGE_NAMES = ["Ask", "Build", "Compute", "Check", "Conclude"];

function need(cond: boolean, field: string, msg: string): void {
  if (!cond) throw new ScoreError(field, msg);
}

export function validateAttempt(a: unknown): asserts a is Attempt {
  need(isObj(a), "(attempt)", "must be an object");
  const x = a as Record<string, unknown>;
  need(x.schema === 1, "schema", "must be 1");
  need(isStr(x.id) && x.id.length > 0, "id", "must be a non-empty string");
  need(x.kind === "estimation" || x.kind === "business", "kind", 'must be "estimation" or "business"');
  need(x.format === "candidate-led" || x.format === "interviewer-led", "format", 'must be "candidate-led" or "interviewer-led"');
  need(x.mode === "practice" || x.mode === "interview", "mode", 'must be "practice" or "interview"');
  need(isStr(x.itemId) && x.itemId.length > 0, "itemId", "must be a non-empty string");
  need(x.style === null || isStr(x.style), "style", "must be a string or null");
  need(x.seed === null || (isInt(x.seed) && x.seed >= 0 && x.seed <= 4294967295), "seed", "must be a 32-bit unsigned integer or null");
  need(isInt(x.clockS) && x.clockS > 0, "clockS", "must be a positive integer");
  need(isInt(x.overrunS) && x.overrunS >= 0, "overrunS", "must be a non-negative integer");
  need(x.input === "typed" || x.input === "dictated" || x.input === "mixed", "input", 'must be "typed", "dictated" or "mixed"');
  need(Array.isArray(x.turns), "turns", "must be an array");
  (x.turns as unknown[]).forEach((t, i) => {
    const p = `turns[${i}]`;
    need(isObj(t), p, "must be an object");
    const turn = t as Record<string, unknown>;
    need(turn.who === "interviewer" || turn.who === "candidate", `${p}.who`, 'must be "interviewer" or "candidate"');
    need(isInt(turn.t) && turn.t >= 0, `${p}.t`, "must be a non-negative integer");
    need(isStr(turn.say), `${p}.say`, "must be a string");
    need(turn.stage === undefined || (isStr(turn.stage) && STAGE_NAMES.includes(turn.stage)), `${p}.stage`, "must be a stage name");
    need(turn.durS === undefined || (isInt(turn.durS) && turn.durS >= 0), `${p}.durS`, "must be a non-negative integer");
  });
  need(Array.isArray(x.events), "events", "must be an array");
  (x.events as unknown[]).forEach((e, i) => {
    const p = `events[${i}]`;
    need(isObj(e), p, "must be an object");
    const ev = e as Record<string, unknown>;
    need(isStr(ev.type) && ev.type.length > 0, `${p}.type`, "must be a non-empty string");
    need(isInt(ev.t) && ev.t >= 0, `${p}.t`, "must be a non-negative integer");
    need(ev.recovery === "recovered" || ev.recovery === "not recovered", `${p}.recovery`, 'must be "recovered" or "not recovered"');
  });
  need(isObj(x.hints), "hints", "must be an object");
  for (const [k, v] of Object.entries(x.hints as Record<string, unknown>)) {
    need(STAGE_NAMES.includes(k), `hints.${k}`, "must be a stage name");
    need(isInt(v) && v >= 0, `hints.${k}`, "must be a non-negative integer");
  }
  need(Array.isArray(x.unlocked) && (x.unlocked as unknown[]).every(isStr), "unlocked", "must be an array of strings");
  need(isObj(x.flags), "flags", "must be an object");
  const f = x.flags as Record<string, unknown>;
  need(typeof f.brainstorm === "boolean", "flags.brainstorm", "must be a boolean");
  need(typeof f.gaveUp === "boolean", "flags.gaveUp", "must be a boolean");
}

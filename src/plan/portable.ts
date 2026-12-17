// Export and import of the whole state (spec 11, REQ-139 to REQ-143). Pure.
import type { State } from "../ui/store";
import { freshSkills, isSkill, SKILLS, type SkillMap } from "./skills";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const exportFilename = (d: Date): string => `case-academy-export-${d.toISOString().slice(0, 10)}.json`;

/** REQ-139: the whole state as JSON. Any property named like a key under settings is dropped. */
export function exportState(s: State): string {
  const strip = (v: unknown, inSettings: boolean): unknown => {
    if (Array.isArray(v)) return v.map((x) => strip(x, inSettings));
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .filter(([k]) => !(inSettings && /key|secret|token/i.test(k)))
          .map(([k, x]) => [k, strip(x, inSettings || k === "settings")]),
      );
    }
    return v;
  };
  return JSON.stringify(strip(s, false));
}

export type ImportResult =
  | { ok: true; state: State; counts: { attempts: number; drills: number; sprints: number }; updatedAt: number }
  | { ok: false; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const fail = (reason: string): ImportResult => ({ ok: false, reason });

/** REQ-140, REQ-141: validate before anything is replaced. The reason names the field. */
export function parseImport(text: string): ImportResult {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return fail("The file is larger than 5 megabytes.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("The file is not JSON.");
  }
  if (!isObj(raw)) return fail("The file is not a case-academy export: the top level is not an object.");
  if (raw.schema === undefined) return fail("The file has no schema field.");
  if (raw.schema !== 1) return fail(`Unknown schema ${JSON.stringify(raw.schema)}. This version reads schema 1.`);
  if (!isNum(raw.updatedAt)) return fail("Field updatedAt is not a number.");
  if (!Array.isArray(raw.attempts) || !raw.attempts.every((a) => isObj(a) && isStr(a.id) && isStr(a.itemId) && isStr(a.type) && isNum(a.at) && (a.detail === undefined || isObj(a.detail))))
    return fail("Field attempts is not a list of attempts (id, itemId, type, at).");
  const sprints = raw.sprints ?? [];
  if (!Array.isArray(sprints) || !sprints.every((s) => isObj(s) && isStr(s.id) && isNum(s.seed) && isNum(s.at) && Array.isArray(s.results) &&
    s.results.every((r) => isObj(r) && isStr(r.familyId) && isStr(r.group) && ["right", "wrong", "time"].includes(r.outcome as string) && isNum(r.ms))))
    return fail("Field sprints is not a list of sprints.");
  const drills = raw.drills ?? {};
  if (!isObj(drills) || !Object.values(drills).every((d) => isObj(d) && isNum(d.step) && isNum(d.dueAt) && typeof d.done === "boolean"))
    return fail("Field drills is not a map of drill states (step, dueAt, done).");
  let skills: SkillMap = freshSkills();
  if (raw.skills !== undefined) {
    const k = raw.skills;
    const keys = isObj(k) ? Object.keys(k) : [];
    if (!isObj(k) || !keys.every(isSkill) || !keys.every((s) => { const v = k[s]; return isObj(v) && isNum(v.e) && v.e >= 0 && v.e <= 1 && typeof v.measured === "boolean"; }))
      return fail("Field skills is not a map of skill estimates from 0 to 1.");
    skills = { ...skills, ...(k as Partial<SkillMap>) };
  }
  const diagnostic = raw.diagnostic ?? null;
  if (diagnostic !== null && !(isObj(diagnostic) && isStr(diagnostic.formId) && isNum(diagnostic.next) && Array.isArray(diagnostic.results)))
    return fail("Field diagnostic is not diagnostic progress.");
  const current = raw.current ?? null;
  if (current !== null) {
    const s = isObj(current) ? current.session : null;
    if (!(isObj(current) && isNum(current.elapsedS) && isObj(s) && isStr(s.id) && isStr(s.itemId) && Array.isArray(s.turns) &&
      s.turns.every((t) => isObj(t) && isStr(t.who) && isStr(t.say) && isNum(t.t))))
      return fail("Field current is not an unfinished attempt.");
  }
  const state = {
    schema: 1 as const,
    updatedAt: raw.updatedAt,
    attempts: raw.attempts as State["attempts"],
    sprints: sprints as State["sprints"],
    drills: drills as State["drills"],
    skills,
    diagnostic: diagnostic as State["diagnostic"],
    current: current as State["current"],
  };
  return { ok: true, state, counts: { attempts: state.attempts.length, drills: Object.keys(state.drills).length, sprints: state.sprints.length }, updatedAt: state.updatedAt };
}

export { SKILLS };

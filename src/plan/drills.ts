// Drill results, spacing and the queue (spec 10, REQ-124 to REQ-127). Pure: time comes in as an argument.
import { SKILLS, type Skill, type SkillMap } from "./skills";

export const MIN_MS = 60_000;
export interface DrillState { step: number; dueAt: number; done: boolean }
export interface DrillRef { id: string; skill: Skill }

/** REQ-124. */
export const drillResult = (ticked: number, length: number): number => (length === 0 ? 0 : ticked / length);

/** REQ-125. An unseen drill starts at step 0. */
export function applySpacing(prev: DrillState | undefined, result: number, now: number): DrillState {
  const step = prev?.step ?? 0;
  if (result < 0.6) return { step: 0, dueAt: now + 8 * MIN_MS, done: false };
  if (result < 0.85) return { step, dueAt: now + 30 * MIN_MS, done: false };
  if (step + 1 >= 2) return { step: step + 1, dueAt: now, done: true };
  return { step: step + 1, dueAt: now + 90 * MIN_MS, done: false };
}

export interface Queue { ids: string[]; nextDueAt: number | null }

/** REQ-126, REQ-127: due drills by due time, then unseen drills by the weakest skill. Ties break by id, so list order never matters. */
export function queue(drills: DrillRef[], states: Record<string, DrillState>, skills: SkillMap, now: number): Queue {
  const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const seen = drills.filter((d) => states[d.id] !== undefined && !states[d.id]!.done);
  const due = seen.filter((d) => states[d.id]!.dueAt <= now).sort((a, b) => states[a.id]!.dueAt - states[b.id]!.dueAt || byId(a.id, b.id));
  const unseen = drills
    .filter((d) => states[d.id] === undefined)
    .sort((a, b) => skills[a.skill].e - skills[b.skill].e || SKILLS.indexOf(a.skill) - SKILLS.indexOf(b.skill) || byId(a.id, b.id));
  const ids = [...due, ...unseen].map((d) => d.id);
  if (ids.length > 0) return { ids, nextDueAt: null };
  const waiting = seen.map((d) => states[d.id]!.dueAt);
  return { ids, nextDueAt: waiting.length === 0 ? null : Math.min(...waiting) };
}

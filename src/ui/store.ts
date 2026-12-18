// Browser state under one key (REQ-135). Falls back to memory when storage is unavailable (REQ-138).
import { countAttempts } from "../engine/practice";
import type { Session } from "../interview/engine";
import type { SprintResult } from "../interview/sprint";
import type { DiagnosticProgress } from "../plan/diagnostic";
import type { DrillState } from "../plan/drills";
import { freshSkills, type SkillMap } from "../plan/skills";

export const KEY = "case-academy:v1";

export interface StoredAttempt {
  id: string;
  itemId: string;
  type: string;
  at: number;
  detail?: Record<string, unknown>;
}
export interface StoredSprint { id: string; seed: number; at: number; results: SprintResult[] }
export interface CurrentAttempt { session: Session; elapsedS: number }
export interface State {
  schema: 1;
  updatedAt: number;
  attempts: StoredAttempt[];
  sprints: StoredSprint[];
  drills: Record<string, DrillState>;
  skills: SkillMap;
  diagnostic: DiagnosticProgress | null;
  current?: CurrentAttempt | null;
}

export const emptyState = (): State => ({ schema: 1, updatedAt: 0, attempts: [], sprints: [], drills: {}, skills: freshSkills(), diagnostic: null, current: null });
const empty = emptyState;
let memory: State = empty();
let backend: Storage | null | undefined;
let failed = false;

/** Tests inject a storage object; undefined restores the browser's own. */
export function setBackend(b: Storage | null | undefined): void {
  backend = b;
  memory = empty();
  failed = false;
}

function storage(): Storage | null {
  if (backend !== undefined) return backend;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** REQ-138: true when progress will not be kept. */
export const storageNotice = (): boolean => failed || storage() === null;

export function loadState(): State {
  const s = storage();
  if (!s) return memory;
  // REQ-138: once a write has failed, storage holds an older copy; memory is the truth until a write succeeds
  if (failed) return memory;
  try {
    const raw = s.getItem(KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as Partial<State>;
    if (parsed.schema === 1 && Array.isArray(parsed.attempts)) {
      const base = empty();
      memory = {
        ...base,
        ...parsed,
        attempts: parsed.attempts,
        sprints: Array.isArray(parsed.sprints) ? parsed.sprints : [],
        drills: parsed.drills && typeof parsed.drills === "object" ? parsed.drills : {},
        skills: { ...base.skills, ...(parsed.skills ?? {}) },
        diagnostic: parsed.diagnostic ?? null,
      } as State;
      return memory;
    }
  } catch {
    /* fall through to memory */
  }
  return memory;
}

function write(next: State): State {
  memory = next;
  try {
    const s = storage();
    if (!s) throw new Error("no storage");
    s.setItem(KEY, JSON.stringify(next));
    failed = false;
  } catch {
    failed = true;
  }
  return next;
}

export function addAttempt(a: StoredAttempt): State {
  return write({ ...loadState(), updatedAt: a.at, attempts: [...loadState().attempts, a] });
}

/** REQ-136: the running attempt, written after every candidate turn. */
export function saveCurrent(session: Session, elapsedS: number): State {
  return write({ ...loadState(), updatedAt: Date.now(), current: { session, elapsedS } });
}
export const loadCurrent = (): CurrentAttempt | null => loadState().current ?? null;
export const clearCurrent = (): State => write({ ...loadState(), updatedAt: Date.now(), current: null });

/** Insert or replace a sprint by id: written after every item. */
export function addSprint(sp: StoredSprint): State {
  const st = loadState();
  const rest = st.sprints.filter((x) => x.id !== sp.id);
  return write({ ...st, updatedAt: sp.at, sprints: [...rest, sp] });
}

export function attemptCounts(): Record<string, number> {
  return countAttempts(loadState().attempts);
}

/** REQ-136: one write after every part of the diagnostic. */
export function saveDiagnostic(p: DiagnosticProgress): State {
  return write({ ...loadState(), updatedAt: Date.now(), diagnostic: p });
}
/** The last part is done: keep the estimates, drop the progress. One write. */
export function completeDiagnostic(skills: SkillMap): State {
  return write({ ...loadState(), updatedAt: Date.now(), skills, diagnostic: null });
}
/** REQ-136: one write after every drill result, with the skill estimate it moved. */
export function saveDrillResult(id: string, drill: DrillState, skills: SkillMap): State {
  const st = loadState();
  return write({ ...st, updatedAt: Date.now(), drills: { ...st.drills, [id]: drill }, skills });
}
/** REQ-140: replace the whole state after the candidate confirmed. */
export function replaceState(next: State): State {
  return write(next);
}
/** REQ-144: remove the stored state. */
export function clearAll(): State {
  memory = empty();
  try {
    storage()?.removeItem(KEY);
    failed = false;
  } catch {
    failed = true;
  }
  return memory;
}

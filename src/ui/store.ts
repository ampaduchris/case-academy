// Browser state under one key (REQ-135). Falls back to memory when storage is unavailable (REQ-138).
import { countAttempts } from "../engine/practice";

export const KEY = "case-academy:v1";

export interface StoredAttempt {
  id: string;
  itemId: string;
  type: string;
  at: number;
  detail?: Record<string, unknown>;
}
export interface State {
  schema: 1;
  updatedAt: number;
  attempts: StoredAttempt[];
}

const empty = (): State => ({ schema: 1, updatedAt: 0, attempts: [] });
let memory: State = empty();

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadState(): State {
  const s = storage();
  if (!s) return memory;
  try {
    const raw = s.getItem(KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as State;
    if (parsed.schema === 1 && Array.isArray(parsed.attempts)) {
      memory = parsed;
      return parsed;
    }
  } catch {
    /* fall through to memory */
  }
  return memory;
}

export function addAttempt(a: StoredAttempt): State {
  const next: State = { schema: 1, updatedAt: a.at, attempts: [...loadState().attempts, a] };
  memory = next;
  try {
    storage()?.setItem(KEY, JSON.stringify(next));
  } catch {
    /* memory copy kept */
  }
  return next;
}

export function attemptCounts(): Record<string, number> {
  return countAttempts(loadState().attempts);
}

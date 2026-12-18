// The visitor's key (spec 12.1, REQ-151). Page memory by default; local storage only on the tick, under its own key.
import { PROVIDERS, type ProviderId } from "./providers";

export const KEY_STORAGE = "case-academy:review-key";
export const SETTINGS_STORAGE = "case-academy:review-settings";

let memory = "";
let remembered = false;

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Reads a remembered key into page memory. Called once when the review control first appears. */
export function loadRemembered(): void {
  const v = store()?.getItem(KEY_STORAGE);
  if (v) {
    memory = v;
    remembered = true;
  }
}

export const getKey = (): string => memory;
export const isRemembered = (): boolean => remembered;

export function setKey(key: string): void {
  memory = key;
  if (remembered) store()?.setItem(KEY_STORAGE, key);
}

/** Ticking writes the key to storage; clearing the tick removes it, and the key stays in memory. */
export function setRemember(on: boolean): void {
  remembered = on;
  const s = store();
  if (!s) return;
  if (on && memory) s.setItem(KEY_STORAGE, memory);
  else s.removeItem(KEY_STORAGE);
}

/** Test and reload helper: forgets the page memory as a reload would. Storage is untouched. */
export function resetMemory(): void {
  memory = "";
  remembered = false;
}

/** REQ-144 (GATE 3.8-B): Delete all data removes the remembered key and the review setting, and empties page memory. */
export function forgetAll(): void {
  resetMemory();
  const s = store();
  if (!s) return;
  s.removeItem(KEY_STORAGE);
  s.removeItem(SETTINGS_STORAGE);
}

export interface ReviewSettings {
  provider: ProviderId;
  model: string;
}

export const defaultSettings = (): ReviewSettings => ({ provider: "anthropic", model: PROVIDERS.anthropic.defaultModel });

/** Provider and model name hold no secret, so they are kept apart from the key. */
export function loadSettings(): ReviewSettings {
  try {
    const raw = store()?.getItem(SETTINGS_STORAGE);
    const o = raw ? (JSON.parse(raw) as Partial<ReviewSettings>) : {};
    const provider: ProviderId = o.provider === "gemini" ? "gemini" : "anthropic";
    const model = typeof o.model === "string" && o.model.trim() ? o.model.trim() : PROVIDERS[provider].defaultModel;
    return { provider, model };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(s: ReviewSettings): void {
  store()?.setItem(SETTINGS_STORAGE, JSON.stringify(s));
}

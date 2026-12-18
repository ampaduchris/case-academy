import { beforeEach, describe, expect, it } from "vitest";
import { KEY_STORAGE, getKey, isRemembered, loadRemembered, forgetAll, SETTINGS_STORAGE, saveSettings, resetMemory, setKey, setRemember } from "../src/review/key";
import { CANARY } from "./review-helpers";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  resetMemory();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});

describe("key", () => {
  it("[REQ-151] by default the key is in memory only and storage holds nothing", () => {
    setKey(CANARY);
    expect(getKey()).toBe(CANARY);
    expect([...store.values()].join("")).not.toContain(CANARY);
  });
  it("[REQ-151] a reload forgets an unticked key", () => {
    setKey(CANARY);
    resetMemory();
    loadRemembered();
    expect(getKey()).toBe("");
  });
  it("[REQ-151] the tick writes the key under its own storage key, apart from the app state", () => {
    setKey(CANARY);
    setRemember(true);
    expect(store.get(KEY_STORAGE)).toBe(CANARY);
    expect(KEY_STORAGE).not.toBe("case-academy:v1");
    setKey(CANARY + "2");
    expect(store.get(KEY_STORAGE)).toBe(CANARY + "2");
  });
  it("[REQ-151] a ticked key survives a reload", () => {
    setKey(CANARY);
    setRemember(true);
    resetMemory();
    loadRemembered();
    expect(getKey()).toBe(CANARY);
    expect(isRemembered()).toBe(true);
  });
  it("[REQ-151] clearing the tick removes the key from storage", () => {
    setKey(CANARY);
    setRemember(true);
    setRemember(false);
    expect(store.has(KEY_STORAGE)).toBe(false);
    expect(getKey()).toBe(CANARY);
  });
  it("[REQ-144] [REQ-151] forgetAll clears a ticked key, the setting and page memory", () => {
    setKey(CANARY);
    setRemember(true);
    saveSettings({ provider: "gemini", model: "m" });
    expect(store.has(KEY_STORAGE)).toBe(true);
    expect(store.has(SETTINGS_STORAGE)).toBe(true);
    forgetAll();
    expect(store.has(KEY_STORAGE)).toBe(false);
    expect(store.has(SETTINGS_STORAGE)).toBe(false);
    expect(getKey()).toBe("");
    expect(isRemembered()).toBe(false);
    loadRemembered();
    expect(getKey()).toBe("");
  });
  it("[REQ-139] the export never holds a stored review key", async () => {
    const { exportState } = await import("../src/plan/portable");
    const { emptyState } = await import("../src/ui/store");
    setKey(CANARY);
    setRemember(true);
    expect(exportState(emptyState())).not.toContain(CANARY);
  });
});

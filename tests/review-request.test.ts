import { describe, expect, it, vi } from "vitest";
import { PROVIDERS } from "../src/review/providers";
import { buildPrompt, requestReview } from "../src/review/request";
import { CANARY, anthropicBody, input, stubFetch, validReply, type Seen } from "./review-helpers";

describe("review request", () => {
  it("[REQ-153] one request, to the provider's origin, with the key only in the authentication header", async () => {
    for (const id of ["anthropic", "gemini"] as const) {
      const seen: Seen[] = [];
      const body = id === "anthropic" ? anthropicBody(validReply()) : JSON.stringify({ candidates: [{ content: { parts: [{ text: validReply() }] } }] });
      const spy = vi.spyOn(console, "log");
      const r = await requestReview({ provider: id, model: PROVIDERS[id].defaultModel, key: CANARY, input: input(), fetchFn: stubFetch(200, body, seen) });
      expect(r.ok).toBe(true);
      expect(seen).toHaveLength(1);
      expect(new URL(seen[0]!.url).origin).toBe(PROVIDERS[id].origin);
      expect(seen[0]!.url).not.toContain(CANARY);
      expect(String(seen[0]!.init.body)).not.toContain(CANARY);
      const headers = seen[0]!.init.headers as Record<string, string>;
      expect(Object.values(headers).filter((v) => v.includes(CANARY))).toHaveLength(1);
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });
  it("[REQ-153] the canary is absent from every failure message and from console output", async () => {
    const spies = (["log", "warn", "error", "info"] as const).map((m) => vi.spyOn(console, m));
    const failing = (async () => { throw new Error(`boom ${CANARY}`); }) as unknown as typeof fetch;
    const results = [
      await requestReview({ provider: "anthropic", model: "m", key: CANARY, input: input(), fetchFn: failing }),
      await requestReview({ provider: "anthropic", model: "m", key: CANARY, input: input(), fetchFn: stubFetch(401, "{}") }),
      await requestReview({ provider: "anthropic", model: "m", key: CANARY, input: input(), fetchFn: stubFetch(200, "not json") }),
    ];
    for (const r of results) expect(JSON.stringify(r)).not.toContain(CANARY);
    for (const s of spies) { expect(s).not.toHaveBeenCalled(); s.mockRestore(); }
  });
  it("[REQ-154] the body holds the transcript, prompt, rubric and rule scores, and nothing else", () => {
    const i = input();
    const { system, user } = buildPrompt(i);
    const all = system + user;
    for (const t of i.attempt.turns) expect(all).toContain(t.say);
    expect(all).toContain(i.prompt);
    expect(all).toContain("Two or three targeted questions");
    expect(all).toMatch(/ask: \d \(rule /);
  });
  it("[REQ-154] canaries in the worked key, another attempt and stored state never reach the body", async () => {
    const CAN = "CANARY-WORKED-KEY-9921";
    const i = { ...input(), workedKey: CAN, otherAttempt: { id: CAN, turns: [{ say: CAN }] }, state: { attempts: [CAN] }, item: { key: { Ask: CAN } } };
    const seen: Seen[] = [];
    await requestReview({ provider: "anthropic", model: "m", key: "k", input: i, fetchFn: stubFetch(200, anthropicBody(validReply()), seen) });
    expect(String(seen[0]!.init.body)).not.toContain(CAN);
  });
  it("[REQ-155] building a request or importing the module calls nothing; each call sends once", async () => {
    const seen: Seen[] = [];
    const f = stubFetch(200, anthropicBody(validReply()), seen);
    buildPrompt(input());
    expect(seen).toHaveLength(0);
    await requestReview({ provider: "anthropic", model: "m", key: "k", input: input(), fetchFn: f });
    expect(seen).toHaveLength(1);
    await requestReview({ provider: "anthropic", model: "m", key: "k", input: input(), fetchFn: f });
    expect(seen).toHaveLength(2);
  });
});

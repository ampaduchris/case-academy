import { afterEach, describe, expect, it, vi } from "vitest";
import { requestReview } from "../src/review/request";
import { anthropicBody, input, stubFetch, validReply } from "./review-helpers";

const run = (fetchFn: typeof fetch, timeoutMs?: number) =>
  requestReview({ provider: "anthropic", model: "m", key: "k", input: input(), fetchFn, ...(timeoutMs ? { timeoutMs } : {}) });

afterEach(() => vi.useRealTimers());

describe("review errors", () => {
  it.each([401, 429, 500])("[REQ-156] HTTP %i shows a plain message with the status", async (status) => {
    const r = await run(stubFetch(status, "{}"));
    expect(r).toMatchObject({ ok: false, status });
    expect(r.ok === false && r.message).toContain(String(status));
  });
  it("[REQ-156] a timeout of 60 seconds shows a plain message", async () => {
    vi.useFakeTimers();
    const hang = ((_u: unknown, init?: RequestInit) => new Promise((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("aborted"))))) as unknown as typeof fetch;
    const p = run(hang);
    await vi.advanceTimersByTimeAsync(59_999);
    let done = false;
    void p.then(() => (done = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const r = await p;
    expect(r).toMatchObject({ ok: false });
    expect(r.ok === false && r.message).toContain("60 seconds");
  });
  it("[REQ-156] malformed JSON and a wrong shape each show a plain message", async () => {
    const bad = await run(stubFetch(200, anthropicBody("{not json")));
    expect(bad).toMatchObject({ ok: false, status: 200 });
    const shape = await run(stubFetch(200, anthropicBody(JSON.stringify({ main_weakness: 3 }))));
    expect(shape).toMatchObject({ ok: false, status: 200 });
    expect(shape.ok === false && shape.message).toContain("failed validation");
  });
  it("[REQ-156] a failure leaves the rule scorecard untouched, and a retry works", async () => {
    const i = input();
    const before = JSON.stringify(i.card);
    expect((await requestReview({ provider: "anthropic", model: "m", key: "k", input: i, fetchFn: stubFetch(500, "{}") })).ok).toBe(false);
    expect(JSON.stringify(i.card)).toBe(before);
    expect((await requestReview({ provider: "anthropic", model: "m", key: "k", input: i, fetchFn: stubFetch(200, anthropicBody(validReply())) })).ok).toBe(true);
    expect(JSON.stringify(i.card)).toBe(before);
  });
});

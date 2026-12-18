import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { caseRecord, regresses, runRecord, summarise } from "../src/review/eval";
import { httpRequest, PROVIDERS } from "../src/review/providers";
import { buildPrompt } from "../src/review/request";
import { cannedMismatches, inputFor, loadCanned, loadCases, main, runEval, writeReport, type CannedFile, type CannedRun } from "../scripts/eval-review-run";
import { anthropicBody, CANARY, validReply } from "./review-helpers";

const fail = (message: string) => ({ ok: false as const, message });
const run = (n: number, ok: boolean) => runRecord(n, "ask", null, 200, ok ? { ok: true, review: JSON.parse(validReply("ask")), provider: "anthropic", model: "m" } : fail("bad"));

describe("eval arithmetic", () => {
  it("[REQ-166] 3 of 3 and 2 of 3 pass; 1 of 3 and 0 of 3 fail", () => {
    expect(caseRecord("X", "ask", [run(1, true), run(2, true), run(3, true)])).toMatchObject({ hits: 3, passed: true });
    expect(caseRecord("X", "ask", [run(1, true), run(2, false), run(3, true)])).toMatchObject({ hits: 2, passed: true });
    expect(caseRecord("X", "ask", [run(1, false), run(2, true), run(3, false)])).toMatchObject({ hits: 1, passed: false });
    expect(caseRecord("X", "ask", [run(1, false), run(2, false), run(3, false)])).toMatchObject({ hits: 0, passed: false });
  });
  it("[REQ-166] an invalid reply counts as a failed run and names nothing", () => {
    const r = run(1, false);
    expect(r).toMatchObject({ named: null, pass: false, error: "bad" });
  });
  it("[REQ-166] a reply naming another dimension is a failed run, with the dimension kept", () => {
    const r = runRecord(1, "build", null, 200, { ok: true, review: JSON.parse(validReply("ask")), provider: "anthropic", model: "m" });
    expect(r).toMatchObject({ named: "ask", pass: false });
  });
  it("[REQ-167] the bar is 8 of 10; a later run regresses at 2 or more cases fewer than the baseline", () => {
    const mk = (n: number) => Array.from({ length: 10 }, (_, i) => ({ id: `R${i}`, planted: "ask" as const, runs: [], hits: 0, passed: i < n }));
    expect(summarise(mk(8))).toEqual({ passed: 8, of: 10, meetsBar: true });
    expect(summarise(mk(7)).meetsBar).toBe(false);
    expect(regresses(9, 7)).toBe(true);
    expect(regresses(9, 8)).toBe(false);
    expect(regresses(8, 8)).toBe(false);
    expect(regresses(8, 9)).toBe(false);
  });
});

describe("eval runner, canned", () => {
  it("[REQ-166] the canned run reproduces its expected block, with R03 and R09 failed and the bar met at 8 of 10", async () => {
    const canned = loadCanned();
    const r = await runEval({ provider: "anthropic", model: "m", key: "canned", canned });
    expect(cannedMismatches(r, canned)).toEqual([]);
    expect(r.cases.filter((c) => !c.passed).map((c) => c.id)).toEqual(["R03", "R09"]);
    expect(r.cases.every((c) => c.runs.length === 3)).toBe(true);
    expect(r).toMatchObject({ passed: 8, of: 10, meetsBar: true });
  });
  it("[REQ-166] the report keeps every reply, named dimension and pass or fail per run, in a dated file", async () => {
    const r = await runEval({ provider: "anthropic", model: "m", key: "canned", canned: loadCanned() });
    const dir = mkdtempSync(join(tmpdir(), "er-"));
    const path = writeReport(r, dir);
    expect(path).toMatch(/review-eval-\d{4}-\d{2}-\d{2}-canned\.json$/);
    const saved = JSON.parse(readFileSync(path, "utf8")) as typeof r;
    expect(saved.cases).toHaveLength(10);
    for (const c of saved.cases) for (const x of c.runs) {
      expect(x).toHaveProperty("named");
      expect(typeof x.pass).toBe("boolean");
      expect(x.reply === null || typeof x.reply === "string").toBe(true);
    }
    expect(saved.cases[0]!.runs[0]!.reply).toContain("main_weakness");
  });
  it("[REQ-166] a planted weakness the canned review misses is reported as a failed case, and a changed answer is caught", async () => {
    const canned = loadCanned();
    const r = await runEval({ provider: "anthropic", model: "m", key: "canned", canned });
    expect(r.cases.find((c) => c.id === "R03")).toMatchObject({ planted: "compute", passed: false });
    const altered: CannedFile = JSON.parse(JSON.stringify(canned));
    const runs = altered.runs["R01"] as CannedRun[];
    runs[0]!.text = validReply("build");
    const r2 = await runEval({ provider: "anthropic", model: "m", key: "canned", canned: altered });
    expect(cannedMismatches(r2, canned).length).toBeGreaterThan(0);
  });
  it("[REQ-166] the command line with --canned exits 0, writes its file, and a real run without a key exits 2 and calls nothing", async () => {
    const out = mkdtempSync(join(tmpdir(), "er-"));
    const lines: string[] = [];
    expect(await main(["--canned", "--out", out], {}, (s) => lines.push(s))).toBe(0);
    expect(readdirSync(out)).toHaveLength(1);
    expect(lines.join("\n")).toContain("8 of 10 cases passed");
    const lines2: string[] = [];
    expect(await main(["--out", out], {}, (s) => lines2.push(s))).toBe(2);
    expect(lines2.join("\n")).toContain("ANTHROPIC_API_KEY");
  });
  it("[REQ-166] the key for a real run is read from the environment and goes only in the header", async () => {
    const seen: { url: string; headers: Record<string, string> }[] = [];
    const f = (async (u: string, init: RequestInit) => {
      seen.push({ url: u, headers: init.headers as Record<string, string> });
      return new Response(anthropicBody(validReply("ask")), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await runEval({ provider: "anthropic", model: "m", key: CANARY, fetchFn: f, cases: loadCases().slice(0, 1) });
    expect(seen).toHaveLength(3);
    for (const s of seen) expect(Object.values(s.headers).filter((v) => v === CANARY)).toHaveLength(1);
    expect(JSON.stringify(r)).not.toContain(CANARY);
  });
  it("[REQ-154] the request never carries a case's why, goodReview, change or planted dimension (canary test)", () => {
    for (const c of loadCases()) {
      const raw = JSON.parse(readFileSync(join(new URL("..", import.meta.url).pathname, "evals", "review", `${c.id}.json`), "utf8")) as Record<string, string>;
      const { system, user } = buildPrompt(inputFor(c));
      const wire = httpRequest(PROVIDERS.anthropic, "m", "k", system, user).init.body;
      for (const f of ["why", "goodReview", "change"] as const) expect(wire, `${c.id} ${f}`).not.toContain(raw[f]!);
      expect(wire).not.toContain('"planted"');
      expect(wire).not.toContain("goodReview");
    }
  });
});

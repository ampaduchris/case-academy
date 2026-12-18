// The review eval runner (spec 12.3, REQ-166, REQ-167). Node only. Loaded through Vite by scripts/eval-review.ts.
// Never run against a real provider in CI (REQ-168). `--canned` replays hand-written answers and calls no model.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { caseRecord, regresses, runRecord, summarise, type CaseRecord, type Summary } from "../src/review/eval.ts";
import { PROVIDERS, replyText, type ProviderId } from "../src/review/providers.ts";
import { requestReview, type ReviewInput } from "../src/review/request.ts";
import { score } from "../src/scorer/index.ts";
import type { Attempt, Dimension, ScorerItem } from "../src/scorer/types.ts";

const ROOT = new URL("..", import.meta.url).pathname;
export const CASE_DIR = join(ROOT, "evals", "review");
const ITEM_DIR = join(ROOT, "tests", "golden", "items");

export interface EvalCase {
  id: string;
  planted: Dimension;
  attempt: Attempt;
}

export interface CannedRun { label: string; status: number; text: string }
export interface CannedFile {
  runs: Record<string, CannedRun[]>;
  expected: { cases: Record<string, { named: (string | null)[]; hits: number; passed: boolean }>; passed: number; of: number; meetsBar: boolean };
}

export const loadCases = (dir = CASE_DIR): EvalCase[] =>
  readdirSync(dir)
    .filter((f) => /^R\d\d\.json$/.test(f))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as EvalCase);

export const loadCanned = (dir = CASE_DIR): CannedFile => JSON.parse(readFileSync(join(dir, "canned.json"), "utf8")) as CannedFile;
const loadItem = (id: string): ScorerItem => JSON.parse(readFileSync(join(ITEM_DIR, `${id}.json`), "utf8")) as ScorerItem;

/** The request input for a case, built from the attempt and its item only. A case's why, goodReview, change and planted never enter it. */
export function inputFor(c: EvalCase): ReviewInput {
  const item = loadItem(c.attempt.itemId);
  return { attempt: c.attempt, prompt: item.prompt, card: score(c.attempt, item) };
}

const providerBody = (p: ProviderId, text: string): unknown =>
  p === "anthropic" ? { content: [{ type: "text", text }] } : { candidates: [{ content: { parts: [{ text }] } }] };

/** A fetch that answers from the canned list, in order, and records how many calls it saw. */
export function cannedFetch(runs: CannedRun[], provider: ProviderId): typeof fetch & { calls: number } {
  let i = 0;
  const f = Object.assign(
    async (): Promise<Response> => {
      const r = runs[i++];
      f.calls = i;
      if (!r) throw new Error("no canned answer left");
      return new Response(r.status === 200 ? JSON.stringify(providerBody(provider, r.text)) : "{}", { status: r.status });
    },
    { calls: 0 },
  );
  return f as unknown as typeof fetch & { calls: number };
}

export interface EvalOptions {
  provider: ProviderId;
  model: string;
  key: string;
  canned?: CannedFile;
  fetchFn?: typeof fetch;
  cases?: EvalCase[];
}

export interface Report {
  date: string;
  runner: "eval-review";
  provider: ProviderId;
  model: string;
  canned: boolean;
  cases: CaseRecord[];
  passed: number;
  of: number;
  meetsBar: boolean;
  baseline?: { passed: number; regresses: boolean };
}

/** REQ-166: each case 3 times; every reply, named dimension and pass or fail per run is kept. */
export async function runEval(o: EvalOptions): Promise<Report> {
  const out: CaseRecord[] = [];
  for (const c of o.cases ?? loadCases()) {
    const input = inputFor(c);
    const runs = [];
    const f = o.canned ? cannedFetch(o.canned.runs[c.id] ?? [], o.provider) : o.fetchFn;
    for (let n = 1; n <= 3; n++) {
      let reply: string | null = null;
      let status: number | null = null;
      const spy: typeof fetch = async (u, init) => {
        const res = await (f ?? fetch)(u, init);
        status = res.status;
        const copy = res.clone();
        try {
          reply = replyText(PROVIDERS[o.provider], await copy.json());
        } catch {
          reply = null;
        }
        return res;
      };
      const result = await requestReview({ provider: o.provider, model: o.model, key: o.key, input, fetchFn: spy });
      runs.push(runRecord(n, c.planted, reply, status, result));
    }
    out.push(caseRecord(c.id, c.planted, runs));
  }
  const s: Summary = summarise(out);
  return { date: new Date().toISOString().slice(0, 10), runner: "eval-review", provider: o.provider, model: o.model, canned: !!o.canned, cases: out, ...s };
}

/** `--canned` must reproduce the file's expected block. Returns the differences, empty when it matches. */
export function cannedMismatches(r: Report, canned: CannedFile): string[] {
  const bad: string[] = [];
  for (const c of r.cases) {
    const e = canned.expected.cases[c.id];
    if (!e) { bad.push(`${c.id}: no expected entry`); continue; }
    const named = c.runs.map((x) => x.named);
    if (JSON.stringify(named) !== JSON.stringify(e.named)) bad.push(`${c.id}: named ${JSON.stringify(named)}, expected ${JSON.stringify(e.named)}`);
    if (c.hits !== e.hits || c.passed !== e.passed) bad.push(`${c.id}: ${c.hits} hits, expected ${e.hits}`);
  }
  if (r.passed !== canned.expected.passed || r.of !== canned.expected.of || r.meetsBar !== canned.expected.meetsBar) {
    bad.push(`total ${r.passed} of ${r.of}, expected ${canned.expected.passed} of ${canned.expected.of}`);
  }
  return bad;
}

export function compareBaseline(r: Report, baselinePath: string): Report {
  const b = JSON.parse(readFileSync(baselinePath, "utf8")) as { passed: number };
  return { ...r, baseline: { passed: b.passed, regresses: regresses(b.passed, r.passed) } };
}

export function writeReport(r: Report, dir: string): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `review-eval-${r.date}${r.canned ? "-canned" : ""}.json`);
  writeFileSync(path, JSON.stringify(r, null, 2) + "\n");
  return path;
}

export function formatReport(r: Report): string {
  const lines = r.cases.map((c) => `${c.passed ? "pass" : "FAIL"} ${c.id} planted ${c.planted}: ${c.runs.map((x) => x.named ?? "none").join(", ")} (${c.hits} of 3)`);
  lines.push(`${r.passed} of ${r.of} cases passed. Release bar 8: ${r.meetsBar ? "met" : "not met"}.`);
  if (r.baseline) lines.push(`Baseline ${r.baseline.passed}: ${r.baseline.regresses ? "REGRESSION" : "no regression"}.`);
  if (r.canned) lines.push("Canned answers. Not model output. Says nothing about real review quality.");
  return lines.join("\n");
}

/** The command line. Returns the exit code. */
export async function main(argv: string[], env: Record<string, string | undefined>, log: (s: string) => void): Promise<number> {
  const flag = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const provider: ProviderId = flag("--provider") === "gemini" ? "gemini" : "anthropic";
  const model = flag("--model") ?? PROVIDERS[provider].defaultModel;
  const outDir = flag("--out") ?? join(CASE_DIR, "runs");
  const canned = argv.includes("--canned") ? loadCanned() : undefined;
  let key = "canned";
  if (!canned) {
    const v = env[provider === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"];
    if (!v) { log(`Set ${provider === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"} in the environment, or pass --canned.`); return 2; }
    key = v;
  }
  let r = await runEval({ provider: canned ? "anthropic" : provider, model, key, ...(canned ? { canned } : {}) });
  const base = flag("--baseline");
  if (base) r = compareBaseline(r, base);
  log(formatReport(r));
  log(`Wrote ${writeReport(r, outDir)}`);
  if (canned) {
    const bad = cannedMismatches(r, canned);
    if (bad.length) { log(`Canned run differs from its expected block:\n${bad.join("\n")}`); return 1; }
    return 0;
  }
  return r.baseline?.regresses ? 1 : 0;
}

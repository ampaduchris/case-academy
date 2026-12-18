// Review eval arithmetic (spec 12.3, REQ-166, REQ-167). Pure.
import type { Dimension } from "../scorer/types";
import type { ReviewResult } from "./request";

export const RUNS = 3;
export const RELEASE_BAR = 8;

export interface RunRecord {
  run: number;
  reply: string | null;
  status: number | null;
  named: Dimension | null;
  pass: boolean;
  error: string | null;
}

export interface CaseRecord {
  id: string;
  planted: Dimension;
  runs: RunRecord[];
  hits: number;
  passed: boolean;
}

/** An invalid reply, an error or a timeout names nothing and counts as a failed run. */
export function runRecord(run: number, planted: Dimension, reply: string | null, status: number | null, result: ReviewResult): RunRecord {
  const named = result.ok ? result.review.main_weakness.dimension : null;
  return { run, reply, status, named, pass: named === planted, error: result.ok ? null : result.message };
}

/** A case passes when at least 2 of its 3 runs name the planted dimension. */
export function caseRecord(id: string, planted: Dimension, runs: RunRecord[]): CaseRecord {
  const hits = runs.filter((r) => r.pass).length;
  return { id, planted, runs, hits, passed: hits >= 2 };
}

export interface Summary {
  passed: number;
  of: number;
  meetsBar: boolean;
}

export const summarise = (cases: CaseRecord[]): Summary => {
  const passed = cases.filter((c) => c.passed).length;
  return { passed, of: cases.length, meetsBar: passed >= RELEASE_BAR };
};

/** REQ-167: a later run regresses when it passes 2 or more cases fewer than the baseline. */
export const regresses = (baselinePassed: number, laterPassed: number): boolean => baselinePassed - laterPassed >= 2;

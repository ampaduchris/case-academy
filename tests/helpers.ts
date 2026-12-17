// Shared builders for scorer tests. Test code only.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { score } from "../src/scorer";
import type { Attempt, ScorerItem, Turn } from "../src/scorer/types";

const HERE = new URL(".", import.meta.url).pathname;

export interface Golden extends Attempt {
  set: "tuning" | "holdout";
  level: "strong" | "borderline" | "weak";
  expected: Record<string, [number, number]>;
  skipped: string[];
  why: Record<string, string>;
  targets: string;
}

export function loadItem(id: string): ScorerItem {
  return JSON.parse(readFileSync(join(HERE, "golden", "items", `${id}.json`), "utf8")) as ScorerItem;
}

export function loadGolden(set: "tuning" | "holdout"): Golden[] {
  return readdirSync(join(HERE, "golden"))
    .filter((f) => /^[TH]\d\d\.json$/.test(f))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(HERE, "golden", f), "utf8")) as Golden)
    .filter((g) => g.set === set);
}

export const I = (t: number, say: string): Turn => ({ who: "interviewer", t, say });
export const C = (t: number, say: string, extra: Partial<Turn> = {}): Turn => ({ who: "candidate", t, say, ...extra });

/** A minimal attempt on a fixture item. `itemId` picks the item; defaults follow the kind. */
export function att(
  turns: Turn[],
  o: Partial<Attempt> & { item?: string } = {},
): { attempt: Attempt; item: ScorerItem } {
  const itemId = o.item ?? (o.kind === "business" ? "B-A" : "E-A");
  const item = loadItem(itemId);
  const { item: _drop, ...rest } = o;
  const attempt: Attempt = {
    schema: 1,
    id: "test",
    kind: item.kind,
    format: "candidate-led",
    mode: "interview",
    itemId,
    style: "Standard",
    seed: null,
    clockS: item.clockS,
    overrunS: 0,
    input: "typed",
    turns: [I(0, item.prompt), ...turns],
    events: [],
    hints: {},
    unlocked: [],
    flags: { brainstorm: false, gaveUp: false },
    ...rest,
  };
  return { attempt, item };
}

export const DIMS = ["ask", "build", "drive", "compute", "check", "insight", "create", "conclude", "presence"] as const;

/** The rule id that fired for one dimension of a minimal attempt. */
export function ruleFor(dim: (typeof DIMS)[number], turns: Turn[], o: Partial<Attempt> & { item?: string } = {}): string | undefined {
  const { attempt, item } = att(turns, o);
  return score(attempt, item).rules[dim]?.rule;
}

export type Case = [name: string, turns: Turn[], opts: Partial<Attempt> & { item?: string }, expected: string];

export const Q1 = "Do we count only cafés?";
export const Q2 = "Is a weekday an ordinary working day?";
export const RESTATE = "Let me restate: we want cups of coffee sold in Leeds on one weekday.";
export const STRUCT = "Here is the equation: number of cafés times cups per café.";
export const HYP = "My hypothesis is that chains sell more cups.";
export const START = "I would start with the number of cafés.";
export const CHECKIN = "Does that approach work?";

// The assumption mark (REQ-178, DEV-031, DESIGN.md 4.9). It reads only the text that is already on the screen.
import type { ComponentChildren } from "preact";
import type { ContentItem, Input } from "../engine/practice";

const FIG = /£?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?/g;

const parse = (tok: string): number[] => {
  const n = Number(tok.replace(/[£,%]/g, ""));
  if (!Number.isFinite(n)) return [];
  return tok.endsWith("%") ? [n / 100, n] : [n];
};
const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

const assumed = (inputs: Input[] | undefined): number[] => (inputs ?? []).filter((i) => i.assumption === true).map((i) => i.value);

/** True when the figure as written equals an assumed input as written, or as a percentage. */
const isAssumed = (tok: string, values: number[]) => parse(tok).some((n) => values.some((v) => same(n, v)));

/** The matching figures of a text, as written, in order, once each. */
export function assumedFigures(text: string, inputs: Input[] | undefined): string[] {
  const values = assumed(inputs);
  if (values.length === 0) return [];
  const out: string[] = [];
  for (const m of text.matchAll(FIG)) if (isAssumed(m[0], values) && !out.includes(m[0])) out.push(m[0]);
  return out;
}

/** The text with each assumed figure dotted. The words themselves do not change. */
export function Figures({ text, inputs }: { text: string; inputs: Input[] | undefined }) {
  const values = assumed(inputs);
  if (values.length === 0) return <>{text}</>;
  const parts: ComponentChildren[] = [];
  let at = 0;
  for (const m of text.matchAll(FIG)) {
    if (!isAssumed(m[0], values)) continue;
    const i = m.index ?? 0;
    if (i > at) parts.push(text.slice(at, i));
    parts.push(<span class="fig" key={i}>{m[0]}</span>);
    at = i + m[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

/** The line under the text that names the figures. Nothing when none match. */
export function AssumeLine({ text, inputs, short = false }: { text: string; inputs: Input[] | undefined; short?: boolean }) {
  const figs = assumedFigures(text, inputs);
  if (figs.length === 0) return null;
  return <p class="assume">Assumption: {figs.join(", ")}.{short ? "" : " Invented for this exercise, not taken from a source."}</p>;
}

/** A paragraph of shown text with its figures dotted and its assumption line. */
export function Shown({ text, item, className = "prompt" }: { text: string; item: Pick<ContentItem, "inputs">; className?: string }) {
  return (
    <>
      <p class={className}><Figures text={text} inputs={item.inputs} /></p>
      <AssumeLine text={text} inputs={item.inputs} />
    </>
  );
}

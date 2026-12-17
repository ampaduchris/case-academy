// Figures (spec REQ-057).
export interface Figure {
  raw: string;
  value: number;
  percent: boolean;
  index: number;
  end: number;
}

const MULT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, k: 1e3, m: 1e6, bn: 1e9 };

const FIGURE = /(?<![\p{L}\p{N}])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s?(thousand|million|billion)(?![\p{L}\p{N}])|(k|m|bn)(?![\p{L}\p{N}]))?(%)?/giu;
const LIST_MARKER = /(?:^|[\n;:.!?]\s*)(\d{1,2})\.(?=\s+\p{L})/gu;

export function extractFigures(text: string): Figure[] {
  const markers = new Set<number>();
  for (const m of text.matchAll(LIST_MARKER)) markers.add((m.index ?? 0) + m[0].length - m[1]!.length - 1);
  const out: Figure[] = [];
  for (const m of text.matchAll(FIGURE)) {
    const index = m.index ?? 0;
    const whole = m[0];
    if (markers.has(index) && !m[2] && !m[3] && !m[4] && !m[5]) continue;
    const intPart = m[1]!;
    const bare = !m[2] && !m[3] && !m[4] && !m[5] && !intPart.includes(",");
    const n = Number(intPart.replace(/,/g, ""));
    if (bare && /^\d{4}$/.test(intPart) && n >= 1900 && n <= 2100) continue;
    let value = Number(`${intPart.replace(/,/g, "")}${m[2] ?? ""}`);
    const suffix = (m[3] ?? m[4])?.toLowerCase();
    if (suffix) value *= MULT[suffix]!;
    out.push({ raw: whole, value, percent: Boolean(m[5]), index, end: index + whole.length });
  }
  return out;
}

/** True when two figures read the same, ignoring a shift by thousands ("16.2" and "16.2 million"). */
export function sameFigure(a: number, b: number): boolean {
  if (a === b) return true;
  for (const f of [1e3, 1e-3, 1e6, 1e-6, 1e9, 1e-9]) {
    const x = a * f;
    if (Math.abs(x - b) <= 1e-9 * Math.max(1, Math.abs(b))) return true;
  }
  return false;
}

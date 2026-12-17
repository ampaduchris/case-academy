// Answer parser (spec REQ-113). Never throws. Returns null when unparseable.
export interface Parsed {
  value: number;
  percent: boolean;
}

const SUFFIX: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  bn: 1e9,
  billion: 1e9,
};

const PATTERN = /^(-)?\s*[£$€]?\s*(-)?\s*((?:\d{1,3}(?:[, ]\d{3})+|\d+)(?:\.\d+)?|\.\d+)\s*(k|thousand|m|million|bn|billion)?\s*(%)?$/i;

export function parseAnswer(text: string): Parsed | null {
  if (typeof text !== "string") return null;
  const m = PATTERN.exec(text.trim());
  if (!m) return null;
  if (m[1] && m[2]) return null;
  const digits = (m[3] ?? "").replace(/[, ]/g, "");
  let value = Number(digits);
  const suffix = m[4]?.toLowerCase();
  if (suffix) value *= SUFFIX[suffix]!;
  if (m[5] && suffix) return null;
  if (!Number.isFinite(value)) return null;
  if (m[1] || m[2]) value = -value;
  return { value, percent: Boolean(m[5]) };
}

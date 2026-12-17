// Tolerance check (spec REQ-112).
export function within(x: number, a: number, tol: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(a)) return false;
  if (a === 0) return Math.abs(x) <= 1e-4;
  return Math.abs(x - a) <= Math.abs(a) * tol + 1e-9;
}

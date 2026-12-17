// Rounding and display (spec REQ-115, REQ-116).
export function roundHalfAway(x: number, dp: number): number {
  const sign = x < 0 ? -1 : 1;
  const r = Number(Math.abs(x).toFixed(dp));
  return r === 0 ? 0 : sign * r;
}

/** Reference value shown with British thousands separators. */
export function formatReference(x: number, dp: number): string {
  const r = roundHalfAway(x, dp);
  const [int, frac] = Math.abs(r).toFixed(dp).split(".");
  const grouped = (int ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${r < 0 ? "-" : ""}${grouped}${frac ? `.${frac}` : ""}`;
}

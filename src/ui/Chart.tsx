// Chart drawing shared by Practice and the diagnostic. Unstyled (DEV-018).
import type { ContentItem } from "../engine/practice";

const W = 480;
const H = 240;
const PAD = 32;

export function Chart({ chart }: { chart: NonNullable<ContentItem["chart"]> }) {
  const all = chart.series.flatMap((s) => s.values);
  const max = Math.max(...all, 1);
  const n = chart.x.length;
  const px = (i: number) => PAD + (i * (W - 2 * PAD)) / Math.max(n - 1, 1);
  const py = (v: number) => H - PAD - (v / max) * (H - 2 * PAD);
  const label = `${chart.kind} chart in ${chart.unit}: ${chart.series.map((s) => s.name).join(", ")} by ${chart.x[0]} to ${chart.x[n - 1]}`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="currentColor" />
      <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="currentColor" />
      {chart.series.map((s) =>
        chart.kind === "line" ? (
          <polyline key={s.name} fill="none" stroke="currentColor" points={s.values.map((v, i) => `${px(i)},${py(v)}`).join(" ")} />
        ) : (
          s.values.map((v, i) => (
            <rect key={`${s.name}${i}`} x={px(i) - 8} y={py(v)} width={16} height={H - PAD - py(v)} fill="currentColor" />
          ))
        ),
      )}
    </svg>
  );
}

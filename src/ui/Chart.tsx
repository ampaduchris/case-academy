// Chart drawing shared by Practice and the diagnostic (DESIGN.md 4.10). Marks take classes, never colours.
import type { ContentItem } from "../engine/practice";

type ChartData = NonNullable<ContentItem["chart"]>;

const W = 360;
const H = 230;
const LEFT = 40;
const TOP = 14;
const BASE = 204;

/** At most five steps of 1, 2 or 5 times a power of ten, from zero. */
export function axis(max: number): { step: number; top: number } {
  const hi = Math.max(max, 1);
  for (let p = Math.floor(Math.log10(hi)) - 1; p < 15; p++) {
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** p;
      if (Math.ceil(hi / step) <= 5) return { step, top: Math.ceil(hi / step) * step };
    }
  }
  return { step: hi, top: hi };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const f = (n: number) => String(Math.round(n * 10) / 10);
const fmt = (n: number) => n.toLocaleString("en-GB");

export function Chart({ chart, assumption = false, anchor }: { chart: ChartData; assumption?: boolean; anchor?: string | undefined }) {
  const all = chart.series.flatMap((s) => s.values);
  const { step, top } = axis(Math.max(...all));
  const n = chart.x.length;
  const k = chart.series.length;
  const line = chart.kind === "line";
  const right = line ? 314 : 348;
  const y = (v: number) => BASE - (v / top) * (BASE - TOP);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(v);
  const group = (right - LEFT) / (line ? Math.max(n - 1, 1) : n);
  const cx = (i: number) => (line ? LEFT + i * group : LEFT + group * (i + 0.5));
  const every = n > 8 ? 2 : 1;
  const label = `${line ? "Line" : "Bar"} chart, ${chart.unit.toLowerCase()}, ${chart.x[0]} to ${chart.x[n - 1]}. The data table below holds the figures.`;
  const bw = Math.min(24, Math.round((group * 0.7 - 2 * (k - 1)) / k));
  const sw = (i: number) => `${i === 0 ? "f1" : "f2"}`;

  return (
    <figure class="chart">
      <p class="small"><strong>{cap(chart.unit)}</strong></p>
      {k > 1 ? (
        <ul class="legend">
          {chart.series.map((s, i) => (
            <li key={s.name}>
              <svg viewBox="0 0 16 12" aria-hidden="true">
                {line ? <line class={i === 0 ? "l1" : "l2"} x1="1" x2="15" y1="6" y2="6" /> : <rect class={sw(i)} x="1" y="1" width="12" height="10" rx="2" />}
              </svg>
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {ticks.map((v, i) => (
          <g key={v}>
            <line class={i === 0 ? "base" : "grid"} x1={LEFT} x2={right} y1={f(y(v))} y2={f(y(v))} />
            <text x={LEFT - 6} y={f(y(v) + 4)} text-anchor="end">{fmt(v)}</text>
          </g>
        ))}
        {chart.x.map((x, i) => (i % every === 0 ? <text key={x} x={f(cx(i))} y="222" text-anchor="middle">{x}</text> : null))}
        {line
          ? chart.series.map((s, si) => {
              const last = s.values.length - 1;
              return (
                <g key={s.name}>
                  <polyline class={si === 0 ? "l1" : "l2"} points={s.values.map((v, i) => `${f(cx(i))},${f(y(v))}`).join(" ")} />
                  <circle class={`${sw(si)} dot`} r="5" cx={f(cx(last))} cy={f(y(s.values[last]!))} />
                  {k > 1 ? <text class="name" x={f(cx(last) + 9)} y={f(y(s.values[last]!) + 4)}>{s.name}</text> : null}
                </g>
              );
            })
          : chart.series.map((s, si) =>
              s.values.map((v, i) => {
                const x0 = cx(i) - (k * bw + (k - 1) * 2) / 2 + si * (bw + 2);
                const h = BASE - y(v);
                const r = Math.min(4, h);
                return <path key={`${s.name}${i}`} class={sw(si)} d={`M${f(x0)} ${BASE}v${f(-(h - r))}q0 ${f(-r)} ${f(r)} ${f(-r)}h${f(bw - 2 * r)}q${f(r)} 0 ${f(r)} ${f(r)}v${f(h - r)}z`} />;
              }),
            )}
      </svg>
      {assumption ? <figcaption class="assume">Invented data. An assumption, not taken from a source.</figcaption> : null}
      {!assumption && anchor ? <figcaption class="assume"><a href="#/sources">Source {anchor}</a></figcaption> : null}
      <details>
        <summary>Show data table</summary>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{cap(chart.unit)}</th>
                {chart.series.map((s) => (
                  <th scope="col" class="r" key={s.name}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.x.map((x, i) => (
                <tr key={x}>
                  <th scope="row">{x}</th>
                  {chart.series.map((s) => (
                    <td class="r" key={s.name}>{s.values[i]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

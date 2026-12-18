// Sources page (spec section 13.2): the anchors of content/SOURCES.md. Unstyled semantic HTML (DEV-018).
import { SOURCES } from "./sources-data";

const isUrl = (s: string) => /^https:\/\/[^\s]+$/.test(s);

export function Sources() {
  return (
    <div>
      <h1 tabIndex={-1}>Sources</h1>
      {SOURCES.intro.map((p, i) => <p key={i}>{p}</p>)}
      <table>
        <thead><tr>{SOURCES.header.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {SOURCES.anchors.map((a) => (
            <tr key={a.id}>{a.cells.map((c, i) => (i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i}>{isUrl(c) ? <a href={c}>{c}</a> : c}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

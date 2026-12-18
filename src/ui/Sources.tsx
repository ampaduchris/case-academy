// Sources page (spec section 13.2): the anchors of content/SOURCES.md. Styled to DESIGN.md by session 3.9f.
import { SOURCES } from "./sources-data";

const isUrl = (s: string) => /^https:\/\/[^\s]+$/.test(s);

/** Nine fields in five columns (DESIGN.md 5): the address is the link on the source name. */
export function Sources() {
  const col = (cells: string[], name: string) => cells[SOURCES.header.indexOf(name)] ?? "";
  const num = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? Number(v).toLocaleString("en-GB") : v);
  return (
    <>
      <div class="head">
        <h1 tabIndex={-1}>Sources</h1>
        {SOURCES.intro.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      <div class="scroll" tabIndex={0} role="region" aria-label="Anchors">
        <table class="wide">
          <thead>
            <tr>
              <th scope="col">Id</th>
              <th scope="col">Figure, unit, year</th>
              <th scope="col">Source</th>
              <th scope="col">Quote</th>
              <th scope="col">Accessed, confidence</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.anchors.map((a) => {
              const url = col(a.cells, "URL");
              const name = col(a.cells, "Source");
              return (
                <tr key={a.id}>
                  <th scope="row"><code>{a.id}</code></th>
                  <td><strong class="num">{num(col(a.cells, "Value"))}</strong><br />{col(a.cells, "Unit")}<br />{col(a.cells, "Year")}</td>
                  <td>{isUrl(url) ? <a href={url}>{name}</a> : name}</td>
                  <td>{col(a.cells, "Quote")}</td>
                  <td><time>{col(a.cells, "Accessed")}</time><br />{col(a.cells, "Confidence")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

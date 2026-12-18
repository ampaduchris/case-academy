// Reads the anchor table of content/SOURCES.md (spec REQ-178) for the Sources page.
import raw from "../../content/SOURCES.md?raw";

export interface Anchor {
  id: string;
  cells: string[];
}

export function parseSources(md: string): { header: string[]; anchors: Anchor[]; intro: string[] } {
  const lines = md.split("\n");
  const rows = lines.filter((l) => l.startsWith("|"));
  const split = (l: string) => l.replace(/^\||\|\s*$/g, "").split("|").map((s) => s.trim());
  const header = rows.length ? split(rows[0]!) : [];
  const anchors = rows.slice(2).map((l) => {
    const cells = split(l);
    return { id: cells[0] ?? "", cells };
  });
  const intro = lines.filter((l) => l.trim() && !l.startsWith("|") && !l.startsWith("#"));
  return { header, anchors, intro };
}

export const SOURCES = parseSources(raw);

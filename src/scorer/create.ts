// Idea counting for the brainstorm answer (spec 8.4 Create).
import { LEXICON } from "./lexicon";
import { normalise, wordCount } from "./text";

export interface IdeaCount {
  I: number;
  G: number;
  R: number;
  groupsFirst: boolean;
}

const ORDINAL_START = /^(?:(?:first(?:ly)?|second(?:ly)?|third(?:ly)?|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\b[,:]?|\d{1,2}[.)]|[a-z]\))\s*/i;
const LABEL = /^([^:,;.]{1,40}):\s*(.*)$/s;

function splitClauses(piece: string): string[] {
  const clauses = piece.split(/,\s*(?:and\s+)?|\s+and\s+/i).map((c) => c.trim()).filter(Boolean);
  if (clauses.length >= 3 && clauses.every((c) => wordCount(c) <= 12)) return clauses;
  return [piece];
}

export function countIdeas(text: string): IdeaCount {
  let declared = 0;
  let labels = 0;
  let ideas = 0;
  let reasons = 0;
  let firstIdea = -1;
  let firstLabel = -1;
  let seq = 0;
  const lines = text.split("\n").map((l) => normalise(l).replace(/^\s*(?:\d{1,2}[.)]|[a-z]\))\s*/i, ""));
  for (const line of lines) {
    const sentences = line.split(/(?<=[a-z)'"])\.\s+|[!?]\s+/i).map((s) => s.trim().replace(/[.!?]+$/, "")).filter(Boolean);
    for (let sent of sentences) {
      seq++;
      const intro = /^([^:]{0,60}?):\s*(.*)$/s.exec(sent);
      if (intro && LEXICON.groupIntro.test(intro[1]!.toLowerCase())) {
        const n = /\b(two|three|four|2|3|4)\b/i.exec(intro[1]!)![1]!.toLowerCase();
        declared = Math.max(declared, { two: 2, three: 3, four: 4, "2": 2, "3": 3, "4": 4 }[n]!);
        continue;
      }
      const lab = LABEL.exec(sent);
      if (lab && wordCount(lab[1]!) <= 4 && !/\d/.test(lab[1]!)) {
        labels++;
        if (firstLabel < 0) firstLabel = seq;
        sent = lab[2]!;
        if (!sent) continue;
      }
      if (LEXICON.groupSide.test(sent.toLowerCase())) {
        labels++;
        if (firstLabel < 0) firstLabel = seq;
        continue;
      }
      for (const raw of sent.split(";")) {
        const piece = raw.trim().replace(ORDINAL_START, "").trim();
        if (!piece) continue;
        for (const idea of splitClauses(piece)) {
          ideas++;
          if (firstIdea < 0) firstIdea = seq;
          if (LEXICON.reasonCue.test(idea.toLowerCase())) reasons++;
        }
      }
    }
  }
  const G = Math.max(declared, labels);
  const groupsFirst = G >= 1 && (declared > 0 || (firstLabel >= 0 && (firstIdea < 0 || firstLabel <= firstIdea)));
  return { I: ideas, G, R: reasons, groupsFirst };
}

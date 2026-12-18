// Style rules (spec REQ-093, REQ-187, REQ-188).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { formatProblem } from "../scripts/lint-content";
import { imperativeProblem, loadStyle, misspelt, sourceProblemsFor, sourceTextProblems, stringLiterals, styleProblems, textProblems, userStrings } from "../scripts/lint-style";
import { CAP_FIXES, CONDITION_FIXES, SPARE_FIXES, STAGE_FIXES } from "../src/scorer/fixes";

const ROOT = new URL("..", import.meta.url).pathname;
const style = loadStyle();
const one = (text: string, field = "prompt") => textProblems("x.json", [{ field, text }], style).map(formatProblem);
const items = ["cases", "estimations", "charts", "maths", "drills", "audio", "diagnostic"].flatMap((d) =>
  readdirSync(join(ROOT, "content", d)).filter((f) => f.endsWith(".json")).map((f) => ({ file: `${d}/${f}`, json: JSON.parse(readFileSync(join(ROOT, "content", d, f), "utf8")) })));

describe("style rules over committed text", () => {
  it("[REQ-187] every content item follows the style rules", () => {
    expect(items.flatMap((i) => styleProblems(i.file, i.json).map(formatProblem))).toEqual([]);
  });
  it("[REQ-093] [REQ-187] the scorer and interface source text has no praise, verdict word, em dash or American spelling", () => {
    expect(sourceTextProblems().map(formatProblem)).toEqual([]);
  });
  it("[REQ-188] every fix starts with an allowed verb", () => {
    const fixes = [...Object.values(STAGE_FIXES), ...Object.values(CONDITION_FIXES), ...Object.values(CAP_FIXES), ...SPARE_FIXES];
    expect(fixes.length).toBeGreaterThan(60);
    expect(fixes.flatMap((f) => imperativeProblem("fixes.ts", f, f, style).map(formatProblem))).toEqual([]);
  });
  it("[REQ-188] every drill instruction starts with an allowed verb, and there are 24 of them", () => {
    const drills = items.filter((i) => i.json.type === "drill");
    expect(drills).toHaveLength(24);
    expect(drills.flatMap((d) => imperativeProblem(d.file, "instruction", d.json.instruction, style).map(formatProblem))).toEqual([]);
  });
  it("[REQ-187] [REQ-188] the list of verbs and the glossary are not empty, and the allow-list stays short", () => {
    expect(style.allowedVerbs.length).toBeGreaterThan(30);
    expect(Object.keys(style.allowedWords).length).toBeLessThan(10);
    expect(Object.keys(style.glossary)).toContain("MOT");
    expect(style.bannedPhrases).toEqual(["great", "well done", "good job", "excellent", "impressive", "you've got this", "pass", "fail"]);
  });
});

describe("style rules fail on a fixture each", () => {
  it("[REQ-187] fixture 1: an American spelling fails", () => {
    expect(one("Summarize the data.")).toEqual(["x.json: prompt: \"Summarize\" is not in the British dictionary: try \"Summarise\""]);
  });
  it("[REQ-187] fixture 1b: a misspelling the old flag list did not hold fails, and British spellings pass", () => {
    expect(one("Say the neighbor will recieve it.").map((m) => m.split(": ")[2])).toEqual(["\"neighbor\" is not in the British dictionary", "\"recieve\" is not in the British dictionary"]);
    expect(one("Summarise the colour, centre and behaviour of the neighbour. Analysing is fine.")).toEqual([]);
  });
  it("[REQ-187] the dictionary skips abbreviations, code names and template holes, and honours the allow-list", () => {
    expect(one("The ABC and the XYZ use toFixed and ${someName} in a café.")).toEqual([]);
    expect(misspelt("A caf\u00e9 near the zzxq.", { ...style, allowedWords: {} }).map((m) => m.word)).toEqual(["caf\u00e9", "zzxq"]);
  });
  it("[REQ-187] fixture 2: an em dash fails", () => {
    expect(one("Say the method \u2014 then the sum.")).toEqual(["x.json: prompt: contains an em dash"]);
  });
  it("[REQ-187] fixture 3: an abbreviation before it is written out fails; written out first, it passes", () => {
    expect(one("The MOT test is due.")).toEqual(["x.json: prompt: \"MOT\" is used before it is written out as \"Ministry of Transport\""]);
    expect(one("The Ministry of Transport (MOT) test is due. The MOT test is yearly.")).toEqual([]);
  });
  it("[REQ-187] [REQ-093] fixture 4: a praise phrase fails, and so does a verdict word", () => {
    expect(one("Well done, you have the answer.")).toEqual(["x.json: prompt: praise or verdict word \"well done\""]);
    expect(one("This answer does not pass.")).toEqual(["x.json: prompt: praise or verdict word \"pass\""]);
    expect(one("Passengers were counted.")).toEqual([]);
  });
  it("[REQ-187] the abbreviation rule runs per item and in document order", () => {
    const item = { type: "estimation", title: "Tests", prompt: "How many MOT tests?", note: "Ministry of Transport" };
    expect(styleProblems("e.json", item, style).map(formatProblem)).toEqual(["e.json: prompt: \"MOT\" is used before it is written out as \"Ministry of Transport\""]);
  });
  it("[REQ-188] fixture: a drill that begins with a noun or an adverb fails; a verb passes", () => {
    expect(imperativeProblem("d.json", "instruction", "A short answer is best.", style).map(formatProblem)).toEqual(["d.json: instruction: must start with an allowed verb, not \"A\""]);
    expect(imperativeProblem("d.json", "instruction", "Quickly say it.", style)).toHaveLength(1);
    expect(imperativeProblem("d.json", "instruction", "Say it aloud.", style)).toEqual([]);
  });
  it("[REQ-188] a drill fixture with a bad instruction is caught by the item lint", () => {
    const d = { type: "drill", instruction: "You should say it.", title: "t", model: "m", ticks: ["a", "b"] };
    expect(styleProblems("d.json", d, style).map(formatProblem)).toEqual(["d.json: instruction: must start with an allowed verb, not \"You\""]);
  });
  it("[REQ-187] machine fields are not read as text: ids, formulas and match terms are skipped", () => {
    const j = { id: "colour-fail", formula: "a * 2", keywords: ["fail"], prompt: "Fine." };
    expect(userStrings(j).map((s) => s.field)).toEqual(["prompt"]);
  });
  it("[REQ-093] the spelling scan reads string literals with a space; single quotes and JSX text count", () => {
    expect(stringLiterals('const a = "pass"; const b = "You did great"; const c = `ok ${1}`; const d = \'two words\';')).toEqual(["You did great", "ok ${1}", "two words"]);
    const bad = textProblems("s.ts", stringLiterals('const m = "You did great";').map((t, i) => ({ field: `string ${i + 1}`, text: t })), style).map(formatProblem);
    expect(bad).toEqual(["s.ts: string 1: praise or verdict word \"great\""]);
  });
  it("[REQ-093] [REQ-187] praise planted as JSX text, a single-quoted string or one word fails the source scan", () => {
    const plant = (src: string) => sourceProblemsFor("v.tsx", src, style).map(formatProblem);
    expect(plant("const v = () => <p>Well done, this is an estimate.</p>;")).not.toEqual([]);
    expect(plant("const m = 'Well done, this is an estimate';")).not.toEqual([]);
    expect(plant('const m = "great";')).not.toEqual([]);
    expect(plant("const v = () => <p>A plain estimate from text rules.</p>;")).toEqual([]);
    expect(plant('const m = "Well done, this is an estimate";')).not.toEqual([]);
  });
  it("[REQ-093] code in JSX braces and attribute values is not read as praise", () => {
    expect(sourceProblemsFor("v.tsx", "const v = () => <p class=\"great\">{a > b ? 1 : 2}</p>;", style).map(formatProblem)).toEqual([]);
  });
});

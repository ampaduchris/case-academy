// Content lint: numbers, sources and origin (spec 13.1 to 13.3).
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TYPE_DIRS, formatProblem, lintDir, lintItems } from "../scripts/lint-content";
import { ANCHOR_FIELDS, parseSources } from "../scripts/lint-numbers";

const ROOT = new URL("..", import.meta.url).pathname;
const CONTENT = join(ROOT, "content");
const SOURCES_MD = readFileSync(join(CONTENT, "SOURCES.md"), "utf8");
const { anchors } = parseSources(SOURCES_MD);
const files = (dir: string) => readdirSync(join(CONTENT, dir)).filter((f) => f.endsWith(".json")).sort();
const load = (dir: string, name: string): any => JSON.parse(readFileSync(join(CONTENT, dir, name), "utf8"));
const all = (dir: string) => files(dir).map((f) => ({ file: `${dir}/${f}`, json: load(dir, f) }));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const lintOne = (file: string, json: unknown) => lintItems([{ file, json }], anchors).filter((p) => p.file === file).map(formatProblem);
const lintNoSources = (file: string, json: unknown) => lintItems([{ file, json }]).map(formatProblem);

describe("committed content", () => {
  it("[REQ-175] [REQ-176] [REQ-177] [REQ-178] [REQ-179] [REQ-185] the whole content folder lints with no problem", () => {
    expect(lintDir(CONTENT).map(formatProblem)).toEqual([]);
  });
  it("[REQ-172] every case is complete, and an interviewer-led case has at least 4 scripted questions", () => {
    for (const { file, json } of all("cases")) {
      expect(json.topics.length, file).toBeGreaterThanOrEqual(3);
      expect(json.data.length, file).toBeGreaterThanOrEqual(4);
      for (const d of json.data) expect(d.keywords.length, `${file} ${d.id}`).toBeGreaterThan(0);
      expect(Object.keys(json.key).sort(), file).toEqual(["Ask", "Build", "Check", "Compute", "Conclude"]);
      expect(json.steps.length, file).toBeGreaterThan(0);
      expect(json.timing.length, file).toBe(5);
      if (json.interviewerLed) expect(json.scripted.length, file).toBeGreaterThanOrEqual(4);
    }
  });
  it("[REQ-173] every estimation is complete", () => {
    for (const { file, json } of all("estimations")) {
      expect(json.topics.length, file).toBeGreaterThan(0);
      expect(Object.keys(json.depths).sort(), file).toEqual(["full", "quick"]);
      for (const d of Object.values<any>(json.depths)) {
        expect(d.equation.length, file).toBeGreaterThan(0);
        expect(d.steps.length, file).toBeGreaterThan(0);
      }
      expect(json.reference.expected, file).toBeGreaterThan(0);
      expect(json.tolerance, file).toBeGreaterThanOrEqual(1.2);
      expect(json.check.method.length, file).toBeGreaterThan(0);
      expect(json.sensitive.length, file).toBeGreaterThan(0);
    }
  });
  it("[REQ-185] every content file of every type says origin original", () => {
    for (const dir of Object.values(TYPE_DIRS)) for (const { file, json } of all(dir)) expect(json.origin, file).toBe("original");
  });
  it("[REQ-178] every estimation input that is a real-world figure is anchored, and at least six anchors are in use", () => {
    const used = new Set<string>();
    for (const { json } of all("estimations")) for (const i of json.inputs) if (i.anchor) used.add(i.anchor);
    for (const { json } of all("cases")) for (const i of json.inputs) if (i.anchor) used.add(i.anchor);
    expect(used.size).toBeGreaterThanOrEqual(6);
    expect([...used].sort()).toEqual([...anchors.keys()].sort());
  });
});

describe("schema fixtures", () => {
  const kase = () => clone(load("cases", "c-pharmacy-wait.json"));
  const est = () => clone(load("estimations", "e-nappies.json"));
  it("[REQ-172] an interviewer-led case with 3 scripted questions fails", () => {
    const x = kase();
    x.scripted = x.scripted.slice(0, 3);
    expect(lintNoSources("cases/x.json", x).join("\n")).toContain("scripted");
  });
  it("[REQ-172] a case with 2 clarification topics fails", () => {
    const x = kase();
    x.topics = x.topics.slice(0, 2);
    expect(lintNoSources("cases/x.json", x).join("\n")).toContain("topics");
  });
  it("[REQ-172] a case with no timing plan fails", () => {
    const x = kase();
    delete x.timing;
    expect(lintNoSources("cases/x.json", x).join("\n")).toContain("timing");
  });
  it("[REQ-173] an estimation with one depth, no sensitive input or a tolerance of 1.1 fails", () => {
    const a = est();
    delete a.depths.full;
    expect(lintNoSources("estimations/a.json", a).join("\n")).toContain("depths.full");
    const b = est();
    delete b.sensitive;
    expect(lintNoSources("estimations/b.json", b).join("\n")).toContain("sensitive");
    const c = est();
    c.tolerance = 1.1;
    expect(lintItems([{ file: "estimations/c.json", json: c }]).map((p) => p.field)).toContain("tolerance");
    const d = est();
    delete d.check;
    expect(lintNoSources("estimations/d.json", d).join("\n")).toContain("check");
  });
});

describe("REQ-175 and REQ-176: numbers recompute", () => {
  it("[REQ-175] a case step with a wrong product fails and names the step", () => {
    const x = clone(load("cases", "c-cinema-profit.json"));
    x.steps[0].expected = 370000;
    const p = lintNoSources("cases/x.json", x);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain("steps[0].expected");
    expect(p[0]).toContain("ticket_net");
  });
  it("[REQ-175] a step within its stated tolerance passes; outside it fails", () => {
    const x = clone(load("cases", "c-cinema-profit.json"));
    x.steps[0].expected = 360300;
    expect(lintNoSources("cases/x.json", x)).toEqual([]);
    x.steps[0].expected = 361000;
    expect(lintNoSources("cases/x.json", x)).toHaveLength(1);
  });
  it("[REQ-175] a wrong estimation step, reference or check fails", () => {
    const a = clone(load("estimations", "e-kettles.json"));
    a.depths.full.steps[1].expected = 1;
    expect(lintNoSources("e/a.json", a).join("\n")).toContain("depths.full.steps[1].expected");
    const b = clone(load("estimations", "e-kettles.json"));
    b.reference.expected *= 1.01;
    expect(lintNoSources("e/b.json", b).join("\n")).toContain("reference.expected");
    const c = clone(load("estimations", "e-kettles.json"));
    c.check.expected *= 1.01;
    expect(lintNoSources("e/c.json", c).join("\n")).toContain("check.expected");
  });
  it("[REQ-175] a wrong chart insight fails", () => {
    const x = clone(load("charts", "ch-funnel.json"));
    x.insights[0].expected = 0.04;
    expect(lintNoSources("charts/x.json", x).join("\n")).toContain("insights[0].expected");
  });
  it("[REQ-175] a formula that names an unknown input fails rather than crashing", () => {
    const x = clone(load("cases", "c-gym-price.json"));
    x.steps[0].formula = "price_now - nothing";
    expect(lintNoSources("cases/x.json", x).join("\n")).toContain("steps[0].formula");
  });
  it("[REQ-176] two depths that disagree beyond the tolerance factor fail", () => {
    const x = clone(load("estimations", "e-mot-tests.json"));
    const i = x.inputs.find((n: any) => n.id === "retest");
    i.value = 0.6;
    x.depths.full.steps.at(-1).expected = Math.round(x.depths.full.steps[0].expected * 1.6);
    expect(lintNoSources("e/y.json", load("estimations", "e-mot-tests.json"))).toEqual([]);
    const p = lintNoSources("e/x.json", x);
    // full disagrees with both quick and the reference; quick and the reference still agree.
    expect(p).toHaveLength(2);
    for (const m of p) {
      expect(m).toContain("depths");
      expect(m).toContain("full");
      expect(m).toContain("tolerance factor 1.5");
    }
    expect(p.some((m) => m.includes("quick"))).toBe(true);
    expect(p.some((m) => m.includes("reference"))).toBe(true);
  });
  it("[REQ-176] a check outside the tolerance factor of the reference fails", () => {
    const x = clone(load("estimations", "e-mot-tests.json"));
    x.inputs.find((n: any) => n.id === "per_day").value = 15;
    x.check.expected = 23000 * 15 * 260;
    expect(lintNoSources("e/x.json", x).join("\n")).toContain("check");
  });
});

describe("REQ-177: data never hands over an answer", () => {
  it("[REQ-177] a data item that states a step result fails and names the case, the data item and the step", () => {
    const x = clone(load("cases", "c-cinema-profit.json"));
    x.data[0].text = "Admissions were 80,000. Food and drink made £144,000 this year.";
    const p = lintNoSources("cases/x.json", x);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain("c-cinema-profit");
    expect(p[0]).toContain("d-visits");
    expect(p[0]).toContain("snack_p_this");
  });
  it("[REQ-177] a result within 0.5% leaks; one 1% away does not", () => {
    const x = clone(load("cases", "c-cinema-profit.json"));
    x.data[0].text = "Profit was about £72,300.";
    expect(lintNoSources("cases/x.json", x)).toHaveLength(1);
    x.data[0].text = "Profit was about £72,800.";
    expect(lintNoSources("cases/x.json", x)).toEqual([]);
  });
  it("[REQ-177] a share stated as a percentage leaks too", () => {
    const x = clone(load("cases", "c-cleaning-app.json"));
    x.data[0].text = "The client would need 4.4% of the market.";
    expect(lintNoSources("cases/x.json", x).join("\n")).toContain("share_needed");
  });
});

describe("REQ-178 and REQ-179: sources", () => {
  it("[REQ-178] every anchor in SOURCES.md has all eight fields filled", () => {
    expect(ANCHOR_FIELDS).toHaveLength(8);
    expect(anchors.size).toBeGreaterThanOrEqual(6);
    for (const a of anchors.values()) for (const f of ANCHOR_FIELDS) expect(a.fields[f], `${a.id}.${f}`).not.toBe("");
    expect(parseSources(SOURCES_MD).problems).toEqual([]);
  });
  it("[REQ-178] an anchor row with an empty quote or a bad access date fails", () => {
    const row = SOURCES_MD.split("\n").find((l) => l.startsWith("| A-001"))!;
    const cells = row.split("|");
    cells[7] = "  ";
    cells[8] = " 17 Dec 2026 ";
    const p = parseSources(cells.join("|")).problems.map((x) => x.field);
    expect(p).toContain("A-001.quote");
    expect(p).toContain("A-001.accessed");
  });
  it("[REQ-178] an anchor id that is not in SOURCES.md fails", () => {
    const x = clone(load("estimations", "e-kettles.json"));
    x.inputs[0].anchor = "A-999";
    expect(lintOne("e/x.json", x).join("\n")).toContain("A-999 is not in content/SOURCES.md");
  });
  it("[REQ-178] an input whose value does not match its anchor fails", () => {
    const x = clone(load("estimations", "e-kettles.json"));
    x.inputs[0].value = 30000000;
    expect(lintOne("e/x.json", x).join("\n")).toContain("does not match anchor A-002");
  });
  it("[REQ-178] a figure in a prompt or a key that is neither anchored nor an assumption fails", () => {
    const a = clone(load("estimations", "e-kettles.json"));
    a.prompt = "How many kettles are sold in the UK in a year, when 4,000 shops sell them?";
    expect(lintOne("e/a.json", a).join("\n")).toContain('figure "4,000" is neither anchored nor marked as an assumption');
    const b = clone(load("cases", "c-gym-price.json"));
    b.key.Check += " About 12% of gyms raised prices this year.";
    expect(lintOne("cases/b.json", b).join("\n")).toContain("key.Check");
  });
  it("[REQ-178] a chart that is neither anchored nor marked as an assumption fails", () => {
    const x = clone(load("charts", "ch-returns.json"));
    delete x.assumption;
    expect(lintNoSources("charts/x.json", x).length).toBeGreaterThan(0);
  });
  it("[REQ-178] clock times and position labels are not figures; other numbers are", () => {
    const x = clone(load("charts", "ch-bus-fare-cap.json"));
    x.insights[1].text = "At 16:00 in week 3 of year 2 journeys were flat.";
    expect(lintOne("charts/x.json", x)).toEqual([]);
    x.insights[1].text = "About 17 thousand journeys were lost.";
    expect(lintOne("charts/x.json", x)).toHaveLength(1);
  });
  it("[REQ-178] an anchor that no item uses fails", () => {
    const extra = new Map(anchors);
    extra.set("A-900", { id: "A-900", fields: { ...anchors.get("A-001")!.fields } });
    expect(lintItems(all("estimations"), extra).map(formatProblem).join("\n")).toContain("A-900 is used by no content item");
  });
  it("[REQ-179] an anchor that feeds the tree and also the check fails", () => {
    const x = clone(load("estimations", "e-kettles.json"));
    x.check.formula = "hh_uk * 0.17";
    x.check.expected = 28400000 * 0.17;
    const p = lintOne("e/x.json", x).join("\n");
    expect(p).toContain("REQ-179");
    expect(p).toContain("A-002");
  });
  it("[REQ-179] the check reaching an anchor through a step id is caught", () => {
    const x = clone(load("estimations", "e-kettles.json"));
    x.check.formula = "owners / 6";
    x.check.expected = (28400000 * 0.97) / 6;
    expect(lintOne("e/x.json", x).join("\n")).toContain("REQ-179");
  });
});

describe("REQ-185: origin", () => {
  for (const [type, dir] of Object.entries(TYPE_DIRS)) {
    it(`[REQ-185] a ${type} marked "adapted" fails`, () => {
      const x = clone(load(dir, files(dir)[0]!));
      x.origin = "adapted";
      expect(lintNoSources(`${dir}/x.json`, x).join("\n")).toContain("origin");
    });
  }
});

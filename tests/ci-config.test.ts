import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WF = join(new URL("..", import.meta.url).pathname, ".github", "workflows");
const files = readdirSync(WF).filter((f) => /\.ya?ml$/.test(f));

/** The lines of one job, by indentation: the job key at two spaces, its body deeper. */
function jobs(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  let cur = "";
  let inJobs = false;
  for (const line of text.split("\n")) {
    if (/^jobs:/.test(line)) { inJobs = true; continue; }
    if (!inJobs) continue;
    const m = /^ {2}([\w-]+):\s*$/.exec(line);
    if (m) { cur = m[1]!; out[cur] = ""; continue; }
    if (cur) out[cur] += line + "\n";
  }
  return out;
}

describe("continuous integration", () => {
  it("[REQ-168] no workflow job references a secret or runs the review eval", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(join(WF, f), "utf8");
      for (const [name, body] of Object.entries(jobs(text))) {
        if (name === "gitleaks") continue; // the secret scanner's own token is GitHub's, not a model key
        expect(body, `${f} job ${name}`).not.toMatch(/secrets\./);
        expect(body, `${f} job ${name}`).not.toMatch(/eval:review|eval-review/);
        expect(body, `${f} job ${name}`).not.toMatch(/ANTHROPIC_API_KEY|GEMINI_API_KEY|api[_-]?key/i);
      }
      expect(text, f).not.toMatch(/eval:review|eval-review|ANTHROPIC_API_KEY|GEMINI_API_KEY/);
    }
  });
  it("[REQ-168] the test job holds no secret and the package test script does not run the eval", () => {
    const ci = readFileSync(join(WF, "ci.yml"), "utf8");
    expect(jobs(ci)["test"]).toBeDefined();
    expect(jobs(ci)["test"]).not.toMatch(/secrets\.|env:/);
    const pkg = JSON.parse(readFileSync(join(WF, "..", "..", "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const k of ["test", "check", "build", "trace", "e2e"]) expect(pkg.scripts[k]).not.toMatch(/eval/);
  });

  const root = join(WF, "..", "..");
  const ci = () => readFileSync(join(WF, "ci.yml"), "utf8");
  const json = (f: string) => JSON.parse(readFileSync(join(root, f), "utf8")) as Record<string, any>;

  it("[REQ-200] a Lighthouse job runs three times per route and asserts the median at 90 and 100", () => {
    expect(jobs(ci())["lighthouse"]).toMatch(/lhci autorun/);
    const rc = json("lighthouserc.json");
    expect(rc.ci.collect.numberOfRuns).toBe(3);
    const urls = rc.ci.collect.url as string[];
    for (const r of ["practice", "interview", "plan", "rubric", "sources", "settings"]) {
      expect(urls.some((u) => u.endsWith(`#/${r}`)), r).toBe(true);
    }
    const a = rc.ci.assert.assertions;
    expect(a["categories:performance"]).toEqual(["error", { minScore: 0.9, aggregationMethod: "median" }]);
    expect(a["categories:accessibility"]).toEqual(["error", { minScore: 1, aggregationMethod: "median" }]);
  });
  it("[REQ-201] a size job checks the built JavaScript at 250 kilobytes after gzip", () => {
    expect(jobs(ci())["size"]).toMatch(/size-limit/);
    const sl = json(".size-limit.json") as unknown as Array<{ path: string; limit: string; gzip?: boolean }>;
    expect(sl).toHaveLength(1);
    expect(sl[0]!.path).toMatch(/dist\/assets\/\*\.js/);
    expect(sl[0]!.limit).toBe("250 kB");
    expect(sl[0]!.gzip).toBe(true);
  });
  it("[REQ-203] Stryker targets the scorer and the maths with a 70% break threshold, on request only", () => {
    const sc = json("stryker.config.json");
    expect([...sc.mutate].sort()).toEqual(["src/maths/**/*.ts", "src/scorer/**/*.ts"]);
    expect(sc.thresholds.break).toBe(70);
    // The score counts every mutant: none is left out by kind, by being static, or by a line range.
    expect(sc.mutator).toBeUndefined();
    expect(sc.ignoreStatic).toBeUndefined();
    const job = jobs(ci())["mutation"] ?? "";
    expect(job).toMatch(/stryker run/);
    expect(job).not.toMatch(/schedule/);
    expect(job).toMatch(/workflow_dispatch/);
    expect(job).toMatch(/timeout-minutes:/);
  });
  it("[REQ-204] the workflow meets the build standard", () => {
    const text = ci();
    expect(text).toMatch(/node-version: \["22", "24"\]/);
    expect(text).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(text).not.toMatch(/cron:|schedule:/);
    expect(text).toMatch(/cancel-in-progress: true/);
    for (const [name, body] of Object.entries(jobs(text))) {
      expect(body, `job ${name}`).toMatch(/timeout-minutes:\s*\d+/);
      expect(body, `job ${name}`).toMatch(/runs-on: ubuntu-24\.04/);
    }
    const uses = [...text.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]!);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u, u).toMatch(/@[0-9a-f]{40}$/);
    const test = jobs(text)["test"]!;
    expect(test).toMatch(/npm run trace/);
    expect(test.indexOf("npm test")).toBeLessThan(test.indexOf("npm run trace"));
  });
});

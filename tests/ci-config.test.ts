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
});

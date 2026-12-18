import { defineConfig } from "vitest/config";

// Used only by Stryker (REQ-203). `npm test` runs every suite; this is the subset that tests `src/scorer` and
// `src/maths` directly. Left out: suites that read source text (Stryker rewrites the source), suites that start
// a process, suites that reach the scorer only through the interview, review or page code, and the two suites of
// generated attempts, which run the whole scorer hundreds of times for every mutant.
// A suite missing from this list can only lower the score.
export default defineConfig({
  test: {
    include: [
      "tests/{analysis,caps,caps-table,estimation-range,figures,fixes,noncaps,parse,review-3.9b,rounding}.test.ts",
      "tests/{rubric-page,schema,scorecard,signals,sprint-gen,sprint-result,stages,statements,text,units,within}.test.ts",
      "tests/{calibration,rules}*.test.ts",
    ],
    setupFiles: ["tests/stryker-setup.ts"],
    // One module graph per mutant instead of one per test file. Verdicts are the same (DEV-065); the run is faster.
    isolate: false,
  },
});

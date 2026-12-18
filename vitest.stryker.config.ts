// @ts-nocheck
import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";

// Used only by Stryker (REQ-203). Stryker rewrites the source it mutates, so tests that read source text
// (style lint, boundaries, security policy, spec and CI file checks) cannot run on it. They test text, not
// behaviour, and they are excluded here only. Leaving them out can only lower the mutation score.
export default defineConfig({
  plugins: [preact()],
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: [
      "tests/style-lint.test.ts",
      "tests/banned-names.test.ts",
      "tests/boundaries.test.ts",
      "tests/csp.test.ts",
      "tests/scaffold.test.ts",
      "tests/spec.test.ts",
      "tests/ci-config.test.ts",
      "tests/baseline.test.ts",
    ],
  },
});

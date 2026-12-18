// Loaded only by vitest.stryker.config.ts. A fixed seed gives the same mutation score on every run.
import * as fc from "fast-check";

fc.configureGlobal({ seed: 20261218 });

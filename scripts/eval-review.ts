// `npm run eval:review`. Loads the runner through Vite so that the app's own modules resolve as in the browser build.
import { createServer } from "vite";

const server = await createServer({ configFile: false, logLevel: "silent", appType: "custom", server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const run = (await server.ssrLoadModule("/scripts/eval-review-run.ts")) as typeof import("./eval-review-run.ts");
  process.exitCode = await run.main(process.argv.slice(2), process.env, (s) => console.log(s));
} finally {
  await server.close();
}

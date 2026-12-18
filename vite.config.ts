import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";
import { PROVIDERS } from "./src/review/providers.ts";

// REQ-005. A meta element cannot set frame-ancestors, report-uri or sandbox (spec note N5), so it names only
// the directives it can. Build only: the dev server needs inline script for hot reload.
export const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  `connect-src 'self' ${Object.values(PROVIDERS).map((p) => p.origin).join(" ")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const policy = (): Plugin => ({
  name: "case-academy-csp",
  apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: POLICY }, injectTo: "head-prepend" }],
});

export default defineConfig({
  base: "./",
  build: { assetsInlineLimit: 0 },
  plugins: [preact(), policy()],
  test: { include: ["tests/**/*.test.ts"] },
});

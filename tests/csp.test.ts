import { describe, expect, test } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { PROVIDERS } from "../src/review/providers";
import { checkBuiltPage } from "./csp-lib";

const providerOrigins = Object.values(PROVIDERS).map((p) => p.origin);

describe("checker rejects planted violations", () => {
  const good = `<html><head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' ${providerOrigins.join(" ")}"></head><body><script type="module" src="./a.js"></script></body></html>`;
  test("[REQ-005] a good page has no problems", () => {
    expect(checkBuiltPage(good, providerOrigins)).toEqual([]);
  });
  test("[REQ-005] [REQ-004] an extra connect origin is reported", () => {
    const bad = good.replace("connect-src 'self'", "connect-src 'self' https://evil.example");
    expect(checkBuiltPage(bad, providerOrigins).join("\n")).toContain("evil.example");
  });
  test("[REQ-005] unsafe-eval is reported", () => {
    const bad = good.replace("default-src 'self'", "default-src 'self'; script-src 'self' 'unsafe-eval'");
    expect(checkBuiltPage(bad, providerOrigins).join("\n")).toContain("unsafe-eval");
  });
  test("[REQ-005] an inline script is reported", () => {
    expect(checkBuiltPage(good.replace("</body>", "<script>alert(1)</script></body>"), providerOrigins).join("\n")).toContain("inline script");
  });
  test("[REQ-004] a script, style or image from another origin is reported", () => {
    for (const tag of ['<script src="https://cdn.example/x.js"></script>', '<link rel="stylesheet" href="//cdn.example/x.css">', '<img src="https://cdn.example/x.png">']) {
      expect(checkBuiltPage(good.replace("</body>", `${tag}</body>`), providerOrigins).join("\n")).toContain("cdn.example");
    }
  });
  test("[REQ-005] a missing policy is reported", () => {
    expect(checkBuiltPage("<html><body></body></html>", providerOrigins).join("\n")).toContain("no content security policy");
  });
});

test("[REQ-004] [REQ-005] the built index.html carries the policy and loads nothing from another origin", async () => {
  const out = mkdtempSync(join(tmpdir(), "case-academy-csp-"));
  await build({ logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
  const html = readFileSync(join(out, "index.html"), "utf8");
  expect(checkBuiltPage(html, providerOrigins)).toEqual([]);
}, 60_000);

import { expect, test } from "@playwright/test";

// Spec note N5: a meta policy cannot set every directive. This test shows the browser enforces the ones REQ-005 names.

test("[REQ-005] the built page carries the policy in a meta element", async ({ page }) => {
  await page.goto("/");
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(policy).toContain("default-src 'self'");
  expect(policy).not.toContain("unsafe-eval");
});

test("[REQ-005] the browser blocks eval, an inline script and a request to another origin", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#app")).not.toBeEmpty();
  const out = await page.evaluate(async () => {
    const seen: string[] = [];
    document.addEventListener("securitypolicyviolation", (e) => seen.push(e.violatedDirective));
    let evalError = "none";
    try { eval("1 + 1"); } catch (e) { evalError = (e as Error).name; }
    try { new Function("return 1")(); } catch { /* blocked */ }
    (window as unknown as { __ran?: boolean }).__ran = false;
    const s = document.createElement("script");
    s.textContent = "window.__ran = true";
    document.head.appendChild(s);
    let fetchError = "none";
    try { await fetch("https://example.invalid/x"); } catch (e) { fetchError = (e as Error).name; }
    await new Promise((r) => setTimeout(r, 100));
    return { evalError, ran: (window as unknown as { __ran?: boolean }).__ran, fetchError, seen };
  });
  expect(out.evalError).toBe("EvalError");
  expect(out.ran).toBe(false);
  expect(out.fetchError).toBe("TypeError");
  expect(out.seen).toEqual(expect.arrayContaining(["script-src", "connect-src"]));
});

test("[REQ-004] the page loads no image, font, style or script from another origin", async ({ page }) => {
  const other: string[] = [];
  page.on("request", (r) => { if (new URL(r.url()).origin !== "http://localhost:4173") other.push(r.url()); });
  for (const route of ["practice", "interview", "plan", "rubric", "sources", "settings"]) {
    await page.goto(`/#/${route}`);
    await expect(page.locator("h1")).toBeVisible();
  }
  expect(other).toEqual([]);
});

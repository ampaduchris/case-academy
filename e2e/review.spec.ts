import { expect, test, type Page, type Route } from "@playwright/test";

// Flow 13 (spec 14.1): the model review with a stubbed provider. No real request leaves the browser.
const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"] as const;
const ANSWERS: Record<(typeof STAGES)[number], string> = {
  Ask: "What is the objective, and which area is the depot for?",
  Build: "Here is the equation: new deliveries times contribution, minus rent. My hypothesis is that it pays if most deliveries are new.",
  Compute: "£6.50 minus £4.20 is £2.30 a delivery, because that is revenue less cost.",
  Check: "That seems reasonable. With no shift the net would be about £2,450.",
  Conclude: "Open it, because the net is about £1,070 a month. The risk is the shift.",
};
const KEY = "sk-test-flow13-canary";
const MARKUP = '<img src=x onerror="window.__pwned=1">';

const reply = (quote: string) =>
  JSON.stringify({
    main_weakness: { dimension: "check", t: 120, quote, why: `Why: ${MARKUP}` },
    comments: { ask: "Good.", check: MARKUP },
    fixes: ["Fix one.", "Fix two.", "Fix three."],
  });

async function toScorecard(page: Page) {
  await page.goto("/#/practice");
  await page.getByRole("link", { name: /Bicycle couriers/ }).click();
  await fillStages(page);
}

async function fillStages(page: Page) {
  for (const stage of STAGES) {
    await page.getByRole("textbox", { name: `${stage} answer` }).fill(ANSWERS[stage]);
    await page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
}

test("[REQ-150] with no key the scorecard works and the review control is a one-line reason, not a button", async ({ page }) => {
  await toScorecard(page);
  await expect(page.getByTestId("score-row")).toHaveCount(8);
  await expect(page.getByTestId("review-reason")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask for a model review" })).toHaveCount(0);
});

test("[REQ-151] [REQ-152] [REQ-153] [REQ-155] [REQ-156] [REQ-161] [REQ-162] [REQ-163] flow 13: key in memory, review shown, error path", async ({ page }) => {
  const calls: { url: string; key: string | undefined; body: string }[] = [];
  let mode: "ok" | "error" = "error";
  let quote = ANSWERS.Check;
  await page.route("https://api.anthropic.com/**", async (route: Route) => {
    const req = route.request();
    calls.push({ url: req.url(), key: req.headers()["x-api-key"], body: req.postData() ?? "" });
    if (mode === "error") return route.fulfill({ status: 500, body: "{}" });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ content: [{ type: "text", text: reply(quote) }] }) });
  });
  await toScorecard(page);
  const before = await page.getByTestId("score-row").allTextContents();
  await expect(page.getByTestId("key-notice").getByRole("listitem")).toHaveCount(4);
  await page.getByLabel("Your key").fill(KEY);
  expect(calls).toHaveLength(0); // REQ-155: nothing before the click
  const ask = page.getByRole("button", { name: "Ask for a model review" });

  await ask.click();
  await expect(page.getByTestId("review-error")).toContainText("HTTP 500");
  expect(calls).toHaveLength(1);
  expect(await page.getByTestId("score-row").allTextContents()).toEqual(before);

  mode = "ok";
  await ask.click();
  await expect(page.getByRole("heading", { name: "Model review (advice, not a score)" })).toBeVisible();
  expect(calls).toHaveLength(2);
  expect(new URL(calls[1]!.url).origin).toBe("https://api.anthropic.com");
  expect(calls[1]!.key).toBe(KEY);
  expect(calls[1]!.url).not.toContain(KEY);
  expect(calls[1]!.body).not.toContain(KEY);
  await expect(page.getByTestId("review-source")).toContainText("Anthropic");
  await expect(page.getByTestId("review-quote")).toHaveText(ANSWERS.Check);
  await expect(page.getByTestId("review-why")).toContainText(MARKUP);
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  await expect(page.locator("img[src=x]")).toHaveCount(0);
  expect(await page.getByTestId("score-row").allTextContents()).toEqual(before);

  quote = "words the candidate never said";
  await ask.click();
  await expect(page.getByTestId("review-quote-missing")).toContainText("not found in the transcript");

  // REQ-151: without the tick, a reload empties the field and storage holds no key.
  await page.reload();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(KEY);
  await expect(page.getByRole("textbox", { name: "Ask answer" })).toBeVisible(); // a reload keeps the item route
  await fillStages(page);
  await expect(page.getByLabel("Your key")).toHaveValue("");
});

test("[REQ-151] with the tick the key survives a reload, and clearing the tick removes it", async ({ page }) => {
  await toScorecard(page);
  await page.getByLabel("Your key").fill(KEY);
  await page.getByLabel("remember this key on this device").check();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-key"))).toBe(KEY);
  expect(await page.evaluate(() => localStorage.getItem("case-academy:v1") ?? "")).not.toContain(KEY);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Ask answer" })).toBeVisible();
  await fillStages(page);
  await expect(page.getByLabel("Your key")).toHaveValue(KEY);
  await page.getByLabel("remember this key on this device").uncheck();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-key"))).toBeNull();
});

test("[REQ-144] [REQ-151] delete all data empties a remembered key, in storage and in the field", async ({ page }) => {
  await toScorecard(page);
  await page.getByLabel("Your key").fill(KEY);
  await page.getByLabel("remember this key on this device").check();
  await page.goto("/#/settings");
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-key"))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-settings"))).toBeNull();
  await page.goto("/");
  await toScorecard(page);
  await expect(page.getByLabel("Your key")).toHaveValue("");
});

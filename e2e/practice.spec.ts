import { expect, test, type Page } from "@playwright/test";

const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"] as const;
const ANSWERS: Record<(typeof STAGES)[number], string> = {
  Ask: "What is the objective, and which area is the depot for?",
  Build: "Here is the equation: new deliveries times contribution, minus rent. My hypothesis is that it pays if most deliveries are new.",
  Compute: "£6.50 minus £4.20 is £2.30 a delivery, because that is revenue less cost.",
  Check: "That seems reasonable. With no shift the net would be about £2,450.",
  Conclude: "Open it, because the net is about £1,070 a month. The risk is the shift.",
};

async function openItem(page: Page, title: string) {
  await page.goto("/#/practice");
  await page.getByRole("link", { name: title }).click();
}

test("[REQ-010] [REQ-011] [REQ-013] flow 1: a practice case from start to scorecard", async ({ page }) => {
  await page.goto("/#/practice");
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  for (const g of ["Cases", "Estimations", "Chart sets", "Audio episodes"]) {
    await expect(page.getByRole("heading", { name: g })).toBeVisible();
  }
  await page.getByRole("link", { name: /Bicycle couriers/ }).click();
  for (const stage of STAGES) {
    await expect(page.getByRole("heading", { name: stage, exact: true })).toBeVisible();
    const key = page.getByRole("button", { name: "Show worked key" });
    await expect(key).toBeDisabled();
    await page.getByRole("textbox", { name: `${stage} answer` }).fill(ANSWERS[stage]);
    await expect(key).toBeEnabled();
    await key.click();
    await expect(page.getByTestId("worked-key")).toBeVisible();
    await page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
  await expect(page.getByText("estimate from text rules")).toBeVisible();
  await expect(page.getByRole("link", { name: "the public rubric" })).toHaveAttribute("href", "#/rubric");
  const rows = page.getByTestId("score-row");
  await expect(rows).toHaveCount(8);
  for (const row of await rows.all()) await expect(row.getByTestId("rule-id")).not.toBeEmpty();
  await expect(page.getByText(/total|average|overall/i)).toHaveCount(0);
  await page.goto("/#/practice");
  await expect(page.getByTestId("attempts-c-bike-courier")).toHaveText("1 attempt");
});

test("[REQ-012] [REQ-013] flow 1 variant: one stage left empty is skipped and scored 1", async ({ page }) => {
  await openItem(page, "Bicycle couriers: a second depot");
  for (const stage of STAGES) {
    if (stage !== "Check") await page.getByRole("textbox", { name: `${stage} answer` }).fill(ANSWERS[stage]);
    await page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByTestId("skipped")).toHaveText("Skipped: Check");
  await expect(page.getByTestId("score-row").filter({ has: page.getByTestId("dim").filter({ hasText: /^Check$/ }) }).getByTestId("score")).toHaveText("1");
});

test("[REQ-014] [REQ-015] [REQ-016] flow 2: estimation at both depths, verdict, reference hidden until submission", async ({ page }) => {
  await page.clock.install();
  await openItem(page, "Loaves of bread in a town");
  await expect(page.getByTestId("reference")).toHaveCount(0);
  await expect(page.getByTestId("estimation-tree")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("150000");
  await expect(page.locator("body")).not.toContainText("150,000");
  await page.getByRole("radio", { name: "30 seconds" }).check();
  await expect(page.getByTestId("countdown")).toHaveText("00:30");
  await page.clock.runFor(10_000);
  await expect(page.getByTestId("countdown")).toHaveText("00:20");
  await page.clock.runFor(25_000);
  await expect(page.getByTestId("countdown")).toHaveText("Time up");
  await page.getByRole("textbox", { name: "Build answer" }).fill("Households times loaves per household.");
  await page.getByRole("textbox", { name: "Final figure" }).fill("150000");
  await page.getByRole("button", { name: "Submit figure" }).click();
  await expect(page.getByTestId("verdict")).toHaveText("within range");
  await expect(page.getByTestId("reference")).toBeVisible();
  await expect(page.getByTestId("estimation-tree")).toBeVisible();

  await page.goto("/#/practice");
  await page.getByRole("link", { name: "Loaves of bread in a town" }).click();
  await page.getByRole("radio", { name: "3 minutes" }).check();
  await expect(page.getByTestId("countdown")).toHaveText("03:00");
  await expect(page.getByTestId("reference")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Final figure" }).fill("40");
  await page.getByRole("button", { name: "Submit figure" }).click();
  await expect(page.getByTestId("verdict")).toHaveText("outside range");

  await page.goto("/#/practice");
  await page.getByRole("link", { name: "Loaves of bread in a town" }).click();
  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByTestId("reference")).toBeVisible();
  await expect(page.getByTestId("verdict")).toHaveCount(0);
});

test("[REQ-017] flow 3: chart set, data table by keyboard, tick scoring", async ({ page }) => {
  await openItem(page, "Waiting time through the clinic day");
  await expect(page.locator("svg[role='img']")).toHaveCount(1);
  await expect(page.locator("img")).toHaveCount(0);
  const summary = page.getByText("Show data table");
  await summary.focus();
  await page.keyboard.press("Enter");
  const table = page.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table.getByRole("row")).toHaveCount(11);
  await page.getByRole("textbox", { name: "What the chart shows" }).fill("Waits peak at midday and again at 16:00.");
  await page.getByRole("textbox", { name: "Implication" }).fill("Staffing should follow the two peaks.");
  await page.getByRole("textbox", { name: "Next request" }).fill("Ask for arrivals by hour.");
  await page.getByRole("button", { name: "Show expected insights" }).click();
  const ticks = page.getByRole("checkbox");
  await expect(ticks).toHaveCount(3);
  await ticks.nth(0).check();
  await ticks.nth(1).check();
  await page.getByRole("button", { name: "Score" }).click();
  await expect(page.getByTestId("chart-score")).toHaveText("2 of 3 (0.67)");
});

test("[REQ-018] flow 4: audio episode with speech synthesis", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__spoken = [] as string[];
    w.SpeechSynthesisUtterance = function (this: any, text: string) { this.text = text; };
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak(u: any) { w.__spoken.push(u.text); },
        pause() { w.__spoken.push("<pause>"); },
        resume() {},
        cancel() { w.__spoken.push("<stop>"); },
      },
    });
  });
  await openItem(page, "Reading a chart aloud");
  await expect(page.getByText("Begin with the headline")).toBeVisible();
  await page.getByRole("button", { name: "Play" }).click();
  const first = await page.evaluate(() => (window as any).__spoken[0] as string);
  expect(first).toContain("Begin with the headline");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  expect(await page.evaluate(() => (window as any).__spoken)).toContain("<stop>");
});

test("[REQ-018] flow 4: without speech synthesis the controls are hidden and the script stays", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as any).speechSynthesis;
  });
  await openItem(page, "Reading a chart aloud");
  await expect(page.getByRole("button", { name: "Play" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pause" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
  await expect(page.getByTestId("no-speech")).toHaveText("Speech synthesis is not available in this browser.");
  await expect(page.getByText("Begin with the headline")).toBeVisible();
});

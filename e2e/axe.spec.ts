// REQ-196: axe reports zero serious and zero critical issues on every route and on the scorecard, in light and dark.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ROUTES = ["practice", "interview", "plan", "rubric", "sources", "settings"];
const ITEMS = ["c-bike-courier", "e-town-bread", "ch-bus-fare-cap", "au-reading-charts"];
const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"];
const SAY = "What is the objective? Here is the equation: deliveries times contribution, minus rent. I recommend opening, because the net is positive. The risk is the shift.";

type Found = { where: string; rule: string; impact: string; nodes: string[] };

/** Run axe on the page as it stands. Only serious and critical issues count (STANDARD.md, web-app additions). */
async function scan(page: Page, where: string, out: Found[]) {
  const result = await new AxeBuilder({ page }).analyze();
  for (const v of result.violations) {
    if (v.impact !== "serious" && v.impact !== "critical") continue;
    out.push({ where, rule: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) });
  }
}

async function practiceScorecard(page: Page) {
  await page.goto("/#/practice/c-bike-courier");
  for (const s of STAGES) {
    await page.getByRole("textbox", { name: `${s} answer` }).fill(SAY);
    await page.getByRole("button", { name: s === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByTestId("score-row").first()).toBeVisible();
}

async function interviewRun(page: Page) {
  await page.goto("/#/interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("clock")).toBeVisible();
}

for (const scheme of ["light", "dark"] as const) {
  test(`[REQ-196] axe: zero serious and critical issues on every route, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const found: Found[] = [];
    for (const r of ROUTES) {
      await page.goto(`/#/${r}`);
      await expect(page.locator("main h1").first()).toBeVisible();
      await scan(page, `#/${r}`, found);
    }
    for (const id of ITEMS) {
      await page.goto(`/#/practice/${id}`);
      await expect(page.locator("main h2.title")).toBeVisible();
      await scan(page, `#/practice/${id}`, found);
    }
    await page.goto("/#/interview/sprint");
    await scan(page, "#/interview/sprint setup", found);
    await page.getByRole("button", { name: "Start sprint" }).click();
    await expect(page.getByTestId("question")).toBeVisible();
    await scan(page, "#/interview/sprint run", found);
    await page.goto("/#/plan");
    await page.getByRole("button", { name: "Start diagnostic" }).click();
    await expect(page.getByRole("heading", { name: /^Part 1 of 5/ })).toBeVisible();
    await scan(page, "#/plan diagnostic part 1", found);
    expect(found, JSON.stringify(found, null, 1)).toEqual([]);
  });

  test(`[REQ-196] axe: zero serious and critical issues on the interview run and both scorecards, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const found: Found[] = [];
    await interviewRun(page);
    await scan(page, "interview run", found);
    await page.getByRole("textbox", { name: "Your turn" }).fill("What is the objective of the second depot?");
    await page.getByRole("button", { name: "Send turn" }).click();
    await page.getByRole("textbox", { name: "Your turn" }).fill(SAY);
    await page.getByRole("button", { name: "Send turn" }).click();
    await scan(page, "interview run with turns", found);
    await page.getByRole("button", { name: "End attempt" }).click();
    await expect(page.getByTestId("score-row").first()).toBeVisible();
    await scan(page, "interview scorecard", found);
    await page.getByRole("button", { pressed: false }).first().click();
    await scan(page, "interview scorecard, one dimension lit", found);
    await practiceScorecard(page);
    await scan(page, "practice scorecard", found);
    expect(found, JSON.stringify(found, null, 1)).toEqual([]);
  });
}

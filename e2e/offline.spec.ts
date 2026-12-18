import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { generateSprint, type MathsFamily } from "../src/maths/sprint";

// REQ-003, REQ-004: after the page has loaded the browser goes offline, a flow completes, and the
// request log holds no request to another origin and no policy violation.

async function watch(page: Page) {
  const origin = new URL(process.env.BASE_URL ?? "http://localhost:4173").origin;
  const other: string[] = [];
  const violations: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:") && !r.url().startsWith("blob:") && new URL(r.url()).origin !== origin) other.push(r.url());
  });
  await page.exposeFunction("__violation", (m: string) => violations.push(m));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { __violation: (m: string) => void }).__violation(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return { other, violations };
}
// The route is loaded while online. Once the page has loaded the browser goes offline and nothing navigates again.
async function loadThenOffline(page: Page, route: string) {
  const log = await watch(page);
  await page.goto(`/#/${route}`);
  await page.waitForLoadState("load");
  await page.context().setOffline(true);
  return log;
}
const read = (p: string) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8"));

test("[REQ-003] [REQ-004] flow 1 offline: a practice case to its scorecard", async ({ page }) => {
  const log = await loadThenOffline(page, "practice");
  await page.getByRole("link", { name: /Bicycle couriers/ }).click();
  for (const stage of ["Ask", "Build", "Compute", "Check", "Conclude"]) {
    await expect(page.getByRole("heading", { name: stage, exact: true })).toBeVisible();
    await page.getByRole("textbox", { name: `${stage} answer` }).fill("What is the objective? The equation is deliveries times contribution, because that is profit. About 2,450.");
    await page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
  expect(log.other).toEqual([]);
  expect(log.violations).toEqual([]);
});

test("[REQ-003] [REQ-004] flow 5 offline: a timed interviewer case to its scorecard", async ({ page }) => {
  const log = await loadThenOffline(page, "interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("radio", { name: "Standard" }).check();
  await page.getByRole("checkbox", { name: "Pressure events" }).uncheck();
  await page.getByRole("textbox", { name: "Seed" }).fill("123");
  await page.getByRole("button", { name: "Start" }).click();
  for (const say of ["What is the objective of the second depot?", "Can I see the deliveries a day?", "The equation is new deliveries times contribution, minus rent. I recommend opening, because the net is positive."]) {
    await page.getByRole("textbox", { name: "Your turn" }).fill(say);
    await page.getByRole("button", { name: "Send turn" }).click();
  }
  await expect(page.getByTestId("transcript")).toContainText("Raise annual profit");
  await page.getByRole("button", { name: "End attempt" }).click();
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
  expect(log.other).toEqual([]);
  expect(log.violations).toEqual([]);
});

test("[REQ-003] [REQ-004] flow 9 offline: the diagnostic to the skill map, with a reload that serves the page again", async ({ page }) => {
  const dir = new URL("../content/maths/", import.meta.url);
  const families = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);
  const items = generateSprint(families, read("diagnostic/dx-sample-a.json").parts[3].seed);
  const log = await loadThenOffline(page, "plan");
  const part = (n: number) => expect(page.getByRole("heading", { name: new RegExp(`^Part ${n} of 5`) })).toBeVisible();
  const finish = () => page.getByRole("button", { name: "Finish part" }).click();
  await page.getByRole("button", { name: "Start diagnostic" }).click();
  await part(1);
  await page.getByRole("textbox", { name: "Ask answer" }).fill("What is the objective, and by when?");
  await page.getByRole("textbox", { name: "Build answer" }).fill("Profit is revenue minus cost.");
  await finish();
  await part(2);
  await page.getByRole("link", { name: "Pause diagnostic" }).click();
  // The reload is a new load of the same origin: the network comes back for it, then goes away again.
  await page.context().setOffline(false);
  await page.reload();
  await page.waitForLoadState("load");
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Resume diagnostic" }).click();
  await part(2);
  await page.getByRole("textbox", { name: "Build answer" }).fill("Customers times cups per customer.");
  await page.getByRole("textbox", { name: "Compute answer" }).fill("5,000 times 2 is 10,000.");
  await page.getByRole("textbox", { name: "Check answer" }).fill("Cross-check against the population.");
  await page.getByRole("textbox", { name: "Final figure" }).fill("10000");
  await finish();
  await part(3);
  await page.getByRole("textbox", { name: "What the chart shows" }).fill("Hot drinks fall, cold rise.");
  await page.getByRole("button", { name: "Show expected insights" }).click();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await finish();
  await part(4);
  for (let i = 0; i < 10; i++) {
    await page.getByRole("textbox", { name: "Answer" }).fill(String(items[i]!.reference));
    await page.keyboard.press("Enter");
  }
  await finish();
  await part(5);
  await page.getByRole("textbox", { name: "Conclude answer" }).fill("Recommend capping discounts, because margin fell 18,000.");
  await finish();
  await expect(page.getByRole("heading", { name: "Skill map" })).toBeVisible();
  expect(log.other).toEqual([]);
  expect(log.violations).toEqual([]);
});

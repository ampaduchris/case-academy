// REQ-197 in the browser: the polite live region hears "one minute left" and "time up" once each over a whole
// clock, every interviewer line and every sprint verdict, and never the clock digits.
import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { generateSprint, type MathsFamily } from "../src/maths/sprint";

/** Every node ever added to the live region, in order. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const region = document.querySelector('[data-testid="live"]')!;
    for (const p of region.querySelectorAll("p")) w.__said.push(p.textContent ?? "");
    new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) w.__said.push(n.textContent ?? "");
    }).observe(region, { childList: true });
  });
}
const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said);

test("[REQ-197] a 25 minute interview clock is announced twice over its run, not every second", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/#/interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("clock")).toHaveText("25:00");
  await watch(page);
  await page.clock.runFor(10 * 60_000);
  expect((await said(page)).filter((m) => /minute|time up/i.test(m))).toEqual([]);
  await page.clock.runFor(14 * 60_000 + 5_000);
  await expect(page.getByTestId("clock")).toHaveText(/^00:5\d$/);
  expect((await said(page)).filter((m) => /minute|time up/i.test(m))).toEqual(["One minute left."]);
  await page.clock.runFor(60_000);
  await expect(page.getByTestId("over-label")).toHaveText("over time");
  expect((await said(page)).filter((m) => /minute|time up/i.test(m))).toEqual(["One minute left.", "Time up."]);
  await page.clock.runFor(120_000);
  const all = await said(page);
  expect(all.filter((m) => /minute|time up/i.test(m))).toEqual(["One minute left.", "Time up."]);
  expect(all.some((m) => /^\d{1,2}:\d{2}$/.test(m)), "no clock digits in the region").toBe(false);
});

test("[REQ-197] each interviewer line is announced as it arrives", async ({ page }) => {
  await page.goto("/#/interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("button", { name: "Start" }).click();
  await watch(page);
  await page.getByRole("textbox", { name: "Your turn" }).fill("What is the objective of the second depot?");
  await page.getByRole("button", { name: "Send turn" }).click();
  await expect(page.getByTestId("transcript")).toContainText("Raise annual profit");
  const lines = (await said(page)).filter((m) => m.startsWith("Interviewer: "));
  expect(lines.length).toBeGreaterThanOrEqual(1);
  expect(lines.at(-1)).toContain("Raise annual profit");
});

test("[REQ-197] each sprint verdict is announced, and the verdict panel is not itself a live region", async ({ page }) => {
  const dir = new URL("../content/maths/", import.meta.url);
  const families = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);
  const items = generateSprint(families, 5);
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/#/interview/sprint");
  await page.getByRole("textbox", { name: "Seed" }).fill("5");
  await page.getByRole("button", { name: "Start sprint" }).click();
  await watch(page);
  await page.getByRole("textbox", { name: "Answer" }).fill(String(items[0]!.reference));
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Answer" }).fill("banana");
  await page.keyboard.press("Enter");
  await page.clock.runFor(20_000);
  await expect(page.getByTestId("question")).toHaveText(items[3]!.question);
  expect(await said(page)).toEqual(["Item 1: right.", "Item 2: wrong.", "Item 3: out of time."]);
  await expect(page.getByTestId("last-result")).not.toHaveAttribute("aria-live", /.*/);
  await expect(page.getByRole("status")).toHaveCount(1);
});

test("[REQ-197] a 30 second estimation clock announces time up once and no one-minute message", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/#/practice/e-town-bread");
  await page.getByRole("radio", { name: /30 seconds/ }).check();
  await watch(page);
  await page.clock.runFor(40_000);
  await expect(page.getByTestId("countdown")).toHaveText("Time up");
  expect(await said(page)).toEqual(["Time up."]);
});

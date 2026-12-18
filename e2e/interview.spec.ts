import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { generateSprint, type MathsFamily } from "../src/maths/sprint";

const BIKE = "Bicycle couriers: a second depot";
const DEMAND = "The depot would expect 60 deliveries a day.";

async function setup(page: Page, opts: { item?: string; style?: string; pressure?: boolean; seed?: string } = {}) {
  await page.goto("/#/interview");
  await expect(page.getByRole("heading", { name: "Interview", level: 1 })).toBeVisible();
  await page.getByLabel("Item").selectOption({ label: opts.item ?? BIKE });
  await page.getByRole("radio", { name: opts.style ?? "Standard" }).check();
  const pressure = page.getByRole("checkbox", { name: "Pressure events" });
  if (opts.pressure) await pressure.check();
  else await pressure.uncheck();
  if (opts.seed) await page.getByRole("textbox", { name: "Seed" }).fill(opts.seed);
  await page.getByRole("button", { name: "Start" }).click();
}
async function freeze(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}
const send = async (page: Page, text: string) => {
  await page.getByRole("textbox", { name: "Your turn" }).fill(text);
  await page.getByRole("button", { name: "Send turn" }).click();
};
const transcript = (page: Page) => page.getByTestId("transcript");

test("[REQ-020] [REQ-025] [REQ-026] [REQ-030] [REQ-031] [REQ-032] [REQ-034] [REQ-094] flow 5: timed case, Standard style", async ({ page }) => {
  await page.goto("/#/interview");
  const seed = await page.getByRole("textbox", { name: "Seed" }).inputValue();
  expect(seed).toMatch(/^\d+$/);
  await setup(page, { seed: "123" });
  await expect(page.getByTestId("clock")).toHaveText("25:00");
  await expect(page.locator("body")).not.toContainText(DEMAND);
  const html = await page.content();
  const locked = (JSON.parse(readFileSync("content/cases/c-bike-courier.json", "utf8")).data as { text: string }[]).map((d) => d.text);
  expect(locked.length).toBeGreaterThan(1);
  for (const text of locked) expect(html, text).not.toContain(text);
  await send(page, "What is the objective of the second depot?");
  await expect(transcript(page)).toContainText("Raise annual profit");
  await expect(page.getByRole("textbox", { name: "Your turn" })).toHaveValue("");
  await send(page, "Do you have any data?");
  await expect(transcript(page)).toContainText("On what specifically?");
  await expect(page.locator("body")).not.toContainText(DEMAND);
  await send(page, "Can I see the deliveries a day?");
  await expect(transcript(page)).toContainText(DEMAND);
  await expect(page.getByRole("button", { name: "Hint" })).toHaveCount(0);
  await send(page, "The equation is new deliveries times contribution, minus rent. I recommend opening, because the net is positive. The risk is the shift.");
  await page.getByRole("button", { name: "End attempt" }).click();
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
  await expect(page.getByText("estimate from text rules")).toBeVisible();
  await expect(page.getByRole("link", { name: "the public rubric" })).toHaveAttribute("href", "#/rubric");
  await expect(page.getByTestId("score-row").first()).toBeVisible();
  await expect(page.getByText(/total|average|overall/i)).toHaveCount(0);
});

test("[REQ-026] flow 5 variant: ending with no turn discards the attempt", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "End attempt" }).click();
  await expect(page.getByText("No turn was sent. The attempt was discarded.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Scorecard" })).toHaveCount(0);
});

test("[REQ-035] flow 5 variant: Coach offers hints, logged by stage", async ({ page }) => {
  await setup(page, { item: "Kayak hire: more bookings, less profit", style: "Coach" });
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: "Hint" }).click();
  await expect(page.getByTestId("hints")).toContainText("Build: Split profit into revenue and cost.");
});

test("[REQ-042] [REQ-043] [REQ-040] [REQ-048] flow 6: seeded pressure events and their recoveries", async ({ page }) => {
  await freeze(page);
  await setup(page, { style: "Time-pressed", pressure: true, seed: "1" });
  await expect(transcript(page)).toContainText("Sorry, give me a minute.");
  await expect(page.getByRole("button", { name: "Send turn" })).toBeDisabled();
  await page.clock.runFor(62_000);
  await expect(transcript(page)).toContainText("Where are we?");
  await page.getByRole("textbox", { name: "Your turn" }).fill("Can I see the deliveries and the rent?");
  await expect(page.getByRole("button", { name: "Send turn" })).toBeEnabled();
  await page.getByRole("button", { name: "Send turn" }).click();
  await expect(transcript(page)).toContainText("We have five minutes less than I thought.");
  await send(page, "What is the objective of the second depot?");
  await page.getByRole("button", { name: "End attempt" }).click();
  const events = page.getByTestId("events");
  await expect(events).toContainText("step-away");
  await expect(events).toContainText("time-cut");
  await expect(events).toContainText(/(not recovered|recovered)/);
});

test("[REQ-046] [REQ-049] flow 6 variant: interviewer-led, scripted questions and a skipped final ask", async ({ page }) => {
  await setup(page, { style: "Interviewer-led", pressure: true, seed: "7" });
  for (let k = 0; k < 5; k++) await send(page, "I will think about it.");
  await expect(transcript(page)).toContainText("How would you approach the decision?");
  await expect(transcript(page)).toContainText("That is all I have. Thank you for your time.");
  await send(page, "I recommend opening, because it pays back.");
  await page.getByRole("button", { name: "End attempt" }).click();
  await expect(page.getByTestId("events")).toContainText("skipped-final-ask: recovered");
});

test("[REQ-023] [REQ-137] flow 7: reload mid-case, resume, then timer overrun", async ({ page }) => {
  await freeze(page);
  await setup(page, { style: "Sceptical", pressure: true, seed: "1" });
  await send(page, "Hmm.");
  await page.clock.runFor(120_000);
  await expect(page.getByTestId("clock")).toHaveText("23:00");
  await page.reload();
  await expect(page.getByRole("button", { name: "Discard" })).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByTestId("clock")).toHaveText("23:00");
  await expect(page.getByTestId("paused")).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(page.getByTestId("clock")).toHaveText("23:00");
  await page.getByRole("button", { name: "Continue" }).click();
  await send(page, "Hmm.");
  await send(page, "Hmm.");
  await expect(transcript(page)).toContainText("Before you go on: what is the biggest cost");
  await page.clock.runFor(8 * 60_000);
  await expect(page.getByTestId("over-label")).toHaveCount(0);
  await page.clock.runFor(18 * 60_000);
  await expect(page.getByTestId("over-label")).toHaveText("over time");
  await expect(page.getByRole("status")).toHaveText("Over time");
  await page.clock.runFor(30_000);
  await expect(page.getByTestId("clock")).toHaveText(/^0[0-9]:[0-9]{2}$/);
  await expect(page.getByRole("button", { name: "End attempt" })).toBeEnabled();
});

test("[REQ-110] [REQ-115] [REQ-117] [REQ-136] flow 8: maths sprint with a timeout item", async ({ page }) => {
  const dir = new URL("../content/maths/", import.meta.url);
  const families = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);
  const items = generateSprint(families, 5);
  await freeze(page);
  await page.goto("/#/interview/sprint");
  await expect(page.getByRole("heading", { name: "Maths sprint" })).toBeVisible();
  await page.getByRole("textbox", { name: "Seed" }).fill("5");
  await page.getByRole("button", { name: "Start sprint" }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId("item-count")).toHaveText(`Item ${i + 1} of 10`);
    await expect(page.getByTestId("question")).toHaveText(items[i]!.question);
    await expect(page.getByTestId("countdown")).toHaveText("20");
    if (i === 1) {
      await page.clock.runFor(20_000);
      await expect(page.getByTestId("last-result")).toContainText("Time");
    } else if (i === 2) {
      await page.getByRole("textbox", { name: "Answer" }).fill("banana");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("last-result")).toContainText("Wrong");
    } else {
      await page.getByRole("textbox", { name: "Answer" }).fill(String(items[i]!.reference));
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("last-result")).toContainText("Right");
      await expect(page.getByTestId("last-result")).toContainText(items[i]!.method);
    }
  }
  await expect(page.getByTestId("sprint-summary")).toContainText("Right: 8 of 10");
  await expect(page.getByTestId("sprint-summary")).toContainText("Median time");
});

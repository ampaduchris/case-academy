import { expect, test, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { generateSprint, type MathsFamily } from "../src/maths/sprint";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../content/${p}`, import.meta.url), "utf8"));
const KEY = "case-academy:v1";
const SEED = {
  schema: 1,
  updatedAt: 1000,
  attempts: [
    { id: "c-bike-courier-a", itemId: "c-bike-courier", type: "case", at: 1000 },
    { id: "e-town-bread-b", itemId: "e-town-bread", type: "estimation", at: 2000 },
  ],
  sprints: [{ id: "sprint-x", seed: 5, at: 3000, results: [{ familyId: "mf-margin-change", group: "margins", outcome: "right", ms: 4000 }] }],
  drills: {},
  skills: {},
  diagnostic: null,
  current: null,
};
const seedStorage = async (page: Page, state: unknown = SEED) => {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, v as string); }, [KEY, JSON.stringify(state)]);
};
const part = (page: Page, n: number) => expect(page.getByRole("heading", { name: new RegExp(`^Part ${n} of 5`) })).toBeVisible();
const finishPart = (page: Page) => page.getByRole("button", { name: "Finish part" }).click();

test("[REQ-120] [REQ-121] [REQ-123] [REQ-136] flow 9: diagnostic to skill map, paused and resumed at a part boundary", async ({ page }) => {
  const dir = new URL("../content/maths/", import.meta.url);
  const families = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);
  const form = read("diagnostic/dx-sample-a.json");
  const items = generateSprint(families, form.parts[3].seed);
  await page.goto("/#/plan");
  await expect(page.getByRole("heading", { name: "Sprint plan", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Start diagnostic" }).click();
  await part(page, 1);
  await page.getByRole("textbox", { name: "Ask answer" }).fill("What is the objective, and by when? Restate: profit fell although bookings rose.");
  await page.getByRole("textbox", { name: "Build answer" }).fill("Profit is revenue minus cost. Revenue is hours times price.");
  await finishPart(page);
  await part(page, 2);
  await page.getByRole("link", { name: "Pause diagnostic" }).click();
  await expect(page.getByRole("heading", { name: "Sprint plan", level: 1 })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume diagnostic" }).click();
  await part(page, 2);
  await page.getByRole("textbox", { name: "Build answer" }).fill("Customers times cups per customer.");
  await page.getByRole("textbox", { name: "Compute answer" }).fill("5,000 times 2 is 10,000.");
  await page.getByRole("textbox", { name: "Check answer" }).fill("Cross-check against the population.");
  await page.getByRole("textbox", { name: "Final figure" }).fill("10000");
  await finishPart(page);
  await part(page, 3);
  await page.getByRole("textbox", { name: "What the chart shows" }).fill("Hot drinks fall, cold rise.");
  await page.getByRole("button", { name: "Show expected insights" }).click();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await finishPart(page);
  await part(page, 4);
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId("item-count")).toHaveText(`Item ${i + 1} of 10`);
    await expect(page.getByTestId("question")).toHaveText(items[i]!.question);
    await page.getByRole("textbox", { name: "Answer" }).fill(String(items[i]!.reference));
    // REQ-195: nothing that runs after the answer is typed takes focus from the field
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))));
    await expect(page.getByRole("textbox", { name: "Answer" })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByTestId("sprint-summary")).toContainText("Right: 10 of 10");
  await finishPart(page);
  await part(page, 5);
  await expect(page.getByTestId("findings")).toContainText("Revenue");
  await page.getByRole("textbox", { name: "Conclude answer" }).fill("Recommend capping discounts, because margin fell 18,000 while volume rose.");
  await finishPart(page);
  await expect(page.getByRole("heading", { name: "Skill map" })).toBeVisible();
  await expect(page.getByRole("meter")).toHaveCount(8);
  await expect(page.getByTestId("skill-maths")).toHaveText("Maths: 5 of 5");
  await expect(page.getByTestId("skill-insight")).toHaveText("Insight: 5 of 5");
  await expect(page.getByTestId("skill-drive")).toHaveText("Drive: not yet measured");
  await expect(page.getByTestId("weakest")).toContainText("Weakest skills:");
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY);
  expect(stored.diagnostic).toBeNull();
  expect(stored.skills.maths).toEqual({ e: 1, measured: true });
});

test("[REQ-124] [REQ-125] [REQ-126] [REQ-136] flow 10: spaced drills, due order under an injected time source", async ({ page }) => {
  const askDrill = read("drills/dr-ask-two-questions.json");
  const calcDrill = read("drills/dr-compute-aloud.json");
  // The other drills are marked done, so that the queue holds only the two this flow uses.
  const others = readdirSync(new URL("../content/drills/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).filter((id) => id !== askDrill.id && id !== calcDrill.id);
  await seedStorage(page, { ...SEED, drills: Object.fromEntries(others.map((id) => [id, { step: 2, dueAt: 0, done: true }])) });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  // With the clock paused, effects (hash listener, queue refresh) run only when time moves: settle after each page change.
  const settle = () => page.clock.runFor(50);
  await page.goto("/#/plan");
  await settle();
  const queue = page.getByTestId("queue");
  await expect(queue.getByRole("listitem")).toHaveText([new RegExp(askDrill.title), new RegExp(calcDrill.title)]);
  // fail the ask drill: 1 tick of the list -> due in 8 minutes
  await queue.getByRole("link", { name: askDrill.title }).click();
  await settle();
  await expect(page.getByTestId("drill-instruction")).toHaveText(askDrill.instruction);
  await page.getByRole("textbox", { name: "Your answer" }).fill("A draft.");
  await page.getByRole("button", { name: "Show model answer" }).click();
  await expect(page.getByTestId("drill-model")).toHaveText(askDrill.model);
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Record result" }).click();
  await expect(page.getByTestId("drill-result")).toContainText(`1 of ${askDrill.ticks.length}`);
  await page.getByRole("link", { name: "Back to plan" }).click();
  await settle();
  await expect(queue.getByRole("listitem")).toHaveText([new RegExp(calcDrill.title)]);
  // pass the compute drill with every tick -> due in 90 minutes
  await queue.getByRole("link", { name: calcDrill.title }).click();
  await settle();
  await page.getByRole("textbox", { name: "Your answer" }).fill("Ten per cent, then eight per cent.");
  await page.getByRole("button", { name: "Show model answer" }).click();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: "Record result" }).click();
  await page.getByRole("link", { name: "Back to plan" }).click();
  await settle();
  await expect(queue.getByRole("listitem")).toHaveCount(0);
  await expect(page.getByTestId("next-due")).toContainText("Next drill due");
  await expect(page.getByTestId("skill-ask")).toHaveText("Ask: 2 of 5");
  await expect(page.getByTestId("skill-compute")).toHaveText("Compute: 4 of 5");
  await page.clock.runFor(7 * 60_000);
  await expect(queue.getByRole("listitem")).toHaveCount(0);
  await page.clock.runFor(61_000);
  await expect(queue.getByRole("listitem")).toHaveText([new RegExp(askDrill.title)]);
  await page.clock.runFor(90 * 60_000);
  await expect(queue.getByRole("listitem")).toHaveText([new RegExp(askDrill.title), new RegExp(calcDrill.title)]);
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY);
  expect(stored.drills["dr-ask-two-questions"]).toMatchObject({ step: 0, done: false });
  expect(stored.drills["dr-compute-aloud"]).toMatchObject({ step: 1, done: false });
});

test("[REQ-139] [REQ-140] [REQ-143] flow 11: export, clear, import, the attempt list is equal", async ({ page }) => {
  await seedStorage(page);
  await page.goto("/#/settings");
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  const list = page.getByTestId("attempt-list");
  const before = (await list.textContent())!;
  expect(before).toContain("Bicycle couriers");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export data" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^case-academy-export-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  expect(JSON.parse(readFileSync(path, "utf8"))).toMatchObject({ schema: 1, attempts: [{ id: "c-bike-courier-a" }, { id: "e-town-bread-b" }] });
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByTestId("attempt-list")).toHaveText("No attempts stored.");
  await page.getByLabel("Import file").setInputFiles(path);
  const preview = page.getByTestId("import-preview");
  await expect(preview).toContainText("2 attempts, 0 drills, 1 sprints");
  await expect(preview).toContainText("Last updated");
  await expect(page.getByTestId("attempt-list")).toHaveText("No attempts stored.");
  await page.getByRole("button", { name: "Replace my data" }).click();
  await expect(page.getByTestId("attempt-list")).toHaveText(before);
});

test("[REQ-141] [REQ-142] [REQ-144] flow 12: rejected import, hostile import text, delete all data", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await seedStorage(page);
  await page.goto("/#/settings");
  const list = page.getByTestId("attempt-list");
  const before = (await list.textContent())!;
  const upload = (name: string, body: string | Buffer) => page.getByLabel("Import file").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(body) });
  await upload("a.json", "{not json");
  await expect(page.getByRole("alert")).toContainText("not JSON");
  await upload("b.json", JSON.stringify({ ...SEED, schema: 2 }));
  await expect(page.getByRole("alert")).toContainText("schema");
  await upload("c.json", JSON.stringify({ ...SEED, attempts: "many" }));
  await expect(page.getByRole("alert")).toContainText("attempts");
  await upload("d.json", " ".repeat(5 * 1024 * 1024 + 1));
  await expect(page.getByRole("alert")).toContainText("5 megabytes");
  await expect(list).toHaveText(before);
  await expect(page.getByRole("button", { name: "Replace my data" })).toHaveCount(0);
  // hostile text
  const hostile = "<img src=x onerror=alert(1)>";
  await upload("h.json", JSON.stringify({ ...SEED, attempts: [{ id: "h", itemId: hostile, type: "case", at: 5 }] }));
  await expect(page.getByTestId("import-preview")).toContainText("1 attempts");
  await page.getByRole("button", { name: "Replace my data" }).click();
  await expect(list).toContainText(hostile);
  await expect(page.locator("img[src='x']")).toHaveCount(0);
  await expect(page.locator("main img")).toHaveCount(0);
  // delete all data: cancel first, then confirm
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(list).toContainText(hostile);
  // REQ-144, GATE 3.8-B: a remembered review key and the review setting go too.
  await page.evaluate(() => {
    localStorage.setItem("case-academy:review-key", "sk-flow12-canary");
    localStorage.setItem("case-academy:review-settings", JSON.stringify({ provider: "gemini", model: "m" }));
  });
  await page.getByRole("button", { name: "Delete all data" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(list).toHaveText("No attempts stored.");
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-key"))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("case-academy:review-settings"))).toBeNull();
  expect(dialogs).toEqual([]);
});

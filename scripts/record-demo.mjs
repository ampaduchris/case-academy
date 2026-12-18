// Records the 60-second demo with Playwright. Run: npx vite build && npx vite preview --port 4173, then
// PW_CHANNEL=chrome node scripts/record-demo.mjs. Output: docs/demo/demo.webm
import { chromium } from "@playwright/test";
import { renameSync, rmSync } from "node:fs";

const base = process.env.BASE_URL || "http://localhost:4173";
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: "docs/demo/tmp", size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const pause = (s) => page.waitForTimeout(s * 1000);

await page.goto(`${base}/#/practice`);
await pause(5);
await page.goto(`${base}/#/interview`);
await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
await page.getByRole("textbox", { name: "Seed" }).fill("123");
await pause(2);
await page.getByRole("button", { name: "Start" }).click();
const turns = [
  "What is the objective of the second depot?",
  "Do you have any data on deliveries per day?",
  "Let me structure this: revenue, costs and fixed investment.",
];
for (const t of turns) {
  await page.getByRole("textbox", { name: "Your turn" }).pressSequentially(t, { delay: 40 });
  await pause(1);
  await page.getByRole("button", { name: "Send turn" }).click();
  await pause(4);
}
await page.goto(`${base}/#/rubric`);
await pause(8);
await page.goto(`${base}/#/plan`);
await pause(8);
await page.goto(`${base}/#/sources`);
await pause(6);
await page.goto(`${base}/#/settings`);
await pause(5);
const video = page.video();
await context.close();
await browser.close();
renameSync(await video.path(), "docs/demo/demo.webm");
rmSync("docs/demo/tmp", { recursive: true, force: true });

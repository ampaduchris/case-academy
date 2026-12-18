import { expect, test } from "@playwright/test";

const HEADINGS: [string, string][] = [
  ["practice", "Practice"],
  ["interview", "Interview"],
  ["plan", "Sprint plan"],
  ["rubric", "Rubric"],
  ["sources", "Sources"],
  ["settings", "Settings"],
];

test("[REQ-001] each route renders its heading", async ({ page }) => {
  for (const [route, heading] of HEADINGS) {
    await page.goto(`/#/${route}`);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
});

test("[REQ-001] an unknown fragment shows Practice", async ({ page }) => {
  await page.goto("/#/nope");
  await expect(page.getByRole("heading", { level: 1, name: "Practice" })).toBeVisible();
});

test("[REQ-001] focus moves to the new route's heading", async ({ page }) => {
  await page.goto("/#/practice");
  await page.getByRole("link", { name: "Rubric" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Rubric" })).toBeFocused();
  await page.getByRole("link", { name: "Sources" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Sources" })).toBeFocused();
});

test("[REQ-002] the rubric page shows rules, caps, signals and limits", async ({ page }) => {
  await page.goto("/#/rubric");
  for (const t of ["ASK-1", "C8", "request_vague", "LIM-8"]) await expect(page.getByText(t).first()).toBeVisible();
});

test("[REQ-001] the sources page shows the anchors", async ({ page }) => {
  await page.goto("/#/sources");
  await expect(page.getByRole("cell", { name: "A-001" }).or(page.getByRole("rowheader", { name: "A-001" }))).toBeVisible();
});

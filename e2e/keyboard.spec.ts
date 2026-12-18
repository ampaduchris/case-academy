// REQ-195: every flow can be completed with the keyboard alone, focus is visible, focus moves to the new
// heading and to the next question in a sprint. Flows 1, 5, 8 and 9. No click, fill, check or select call below.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import { generateSprint, type MathsFamily } from "../src/maths/sprint";
import { activate, replaceWith, ringFault, tabTo, typeInto } from "./keys";

const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"] as const;
const SAY: Record<(typeof STAGES)[number], string> = {
  Ask: "What is the objective, and which area is the depot for?",
  Build: "Here is the equation: new deliveries times contribution, minus rent. My hypothesis is that it pays if most deliveries are new.",
  Compute: "£6.50 minus £4.20 is £2.30 a delivery, because that is revenue less cost.",
  Check: "That seems reasonable. With no shift the net would be about £2,450.",
  Conclude: "Open it, because the net is about £1,070 a month. The risk is the shift.",
};
const families = (): MathsFamily[] => {
  const dir = new URL("../content/maths/", import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as MathsFamily);
};

/** The focus is on a heading with this text. Waits for it: focus moves a moment after the screen changes. */
const focusedHeading = async (page: Page, name: string | RegExp) => {
  await expect(page.locator("main h1:focus, main h2:focus, main h3:focus")).toHaveText(name);
  expect(await ringFault(page)).toBeNull();
};

test("[REQ-195] flow 1 by keyboard: a practice case from the list to its scorecard", async ({ page }) => {
  await page.goto("/#/practice");
  await activate(page, page.getByRole("link", { name: /Bicycle couriers/ }));
  await focusedHeading(page, "Bicycle couriers: a second depot");
  for (const stage of STAGES) {
    // the first stage opens under the item heading; each later stage moves focus to its own heading
    if (stage !== "Ask") await focusedHeading(page, stage);
    const key = page.getByRole("button", { name: "Show worked key" });
    await expect(key).toBeDisabled();
    await typeInto(page, page.getByRole("textbox", { name: `${stage} answer` }), SAY[stage]);
    await expect(key).toBeEnabled();
    await activate(page, key);
    await expect(page.getByTestId("worked-key")).toBeVisible();
    await activate(page, page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }));
  }
  await focusedHeading(page, "Bicycle couriers: a second depot");
  await expect(page.getByTestId("score-row")).toHaveCount(8);
  await activate(page, page.getByRole("link", { name: "All practice items" }));
  await expect(page.getByRole("heading", { name: "Practice", level: 1 })).toBeFocused();
});

test("[REQ-195] flow 5 by keyboard: a timed case, Standard style, to its scorecard", async ({ page }) => {
  await page.goto("/#/interview");
  await tabTo(page, page.getByLabel("Item"));
  await page.keyboard.type("Bicycle");
  await expect(page.getByLabel("Item")).toHaveValue(/c-bike-courier/);
  await replaceWith(page, page.getByRole("textbox", { name: "Seed" }), "123");
  await activate(page, page.getByRole("button", { name: "Start" }));
  await focusedHeading(page, "Bicycle couriers: a second depot");
  await expect(page.getByTestId("clock")).toHaveText("25:00");

  const turn = page.getByRole("textbox", { name: "Your turn" });
  const sendTurn = async (text: string) => {
    await typeInto(page, turn, text);
    await activate(page, page.getByRole("button", { name: "Send turn" }));
    // after a send the field is empty and holds focus again, so the next turn can be typed at once
    await expect(turn).toHaveValue("");
    await expect(turn).toBeFocused();
    expect(await ringFault(page)).toBeNull();
  };
  await sendTurn("What is the objective of the second depot?");
  await expect(page.getByTestId("transcript")).toContainText("Raise annual profit");
  await sendTurn("Can I see the deliveries a day?");
  await expect(page.getByTestId("transcript")).toContainText("The depot would expect 60 deliveries a day.");
  await sendTurn("The equation is new deliveries times contribution, minus rent. I recommend opening, because the net is positive. The risk is the shift.");

  // the stepper is a list of buttons and is reachable
  await tabTo(page, page.getByRole("button", { name: "Compute", exact: true }));
  await activate(page, page.getByRole("button", { name: "End attempt" }));
  await focusedHeading(page, "Bicycle couriers: a second depot");
  await expect(page.getByText("estimate from text rules")).toBeVisible();
  // the dimension buttons work with the keyboard and change nothing but the marks
  const first = page.getByRole("button", { pressed: false }).first();
  await tabTo(page, first);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(1);
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0);
});

test("[REQ-195] flow 8 by keyboard: a maths sprint, focus on each next question", async ({ page }) => {
  const items = generateSprint(families(), 5);
  await page.goto("/#/interview/sprint");
  await replaceWith(page, page.getByRole("textbox", { name: "Seed" }), "5");
  await activate(page, page.getByRole("button", { name: "Start sprint" }));
  const answer = page.getByRole("textbox", { name: "Answer" });
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId("item-count")).toHaveText(`Item ${i + 1} of 10`);
    await expect(page.getByTestId("question")).toHaveText(items[i]!.question);
    await expect(answer, `focus on the answer field of item ${i + 1}`).toBeFocused();
    expect(await ringFault(page)).toBeNull();
    await page.keyboard.type(String(items[i]!.reference));
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("last-result")).toContainText("Right");
  }
  await expect(page.getByTestId("sprint-summary")).toContainText("Right: 10 of 10");
  await expect(page.locator("main :focus"), "focus is on the summary when the sprint ends").toHaveText(/^Right: 10 of 10/);
  expect(await ringFault(page)).toBeNull();
  await activate(page, page.getByRole("button", { name: "Back to interviewer mode" }));
  await expect(page.getByRole("heading", { name: "Interview", level: 1 })).toBeVisible();
});

test("[REQ-195] flow 8 by keyboard: a question that times out takes focus to the next answer field", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/#/interview/sprint");
  await activate(page, page.getByRole("button", { name: "Start sprint" }));
  const answer = page.getByRole("textbox", { name: "Answer" });
  await expect(answer).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(answer).not.toBeFocused();
  await page.clock.runFor(21_000);
  await expect(page.getByTestId("item-count")).toHaveText("Item 2 of 10");
  await expect(answer).toBeFocused();
});

test("[REQ-195] flow 9 by keyboard: the diagnostic to the skill map", async ({ page }) => {
  const form = JSON.parse(readFileSync(new URL("../content/diagnostic/dx-sample-a.json", import.meta.url), "utf8"));
  const items = generateSprint(families(), form.parts[3].seed);
  const part = (n: number) => expect(page.getByRole("heading", { name: new RegExp(`^Part ${n} of 5`) })).toBeVisible();
  const finishPart = () => activate(page, page.getByRole("button", { name: "Finish part" }));
  await page.goto("/#/plan");
  await activate(page, page.getByRole("button", { name: "Start diagnostic" }));
  await part(1);
  await typeInto(page, page.getByRole("textbox", { name: "Ask answer" }), "What is the objective, and by when? Restate: profit fell although bookings rose.");
  await typeInto(page, page.getByRole("textbox", { name: "Build answer" }), "Profit is revenue minus cost. Revenue is hours times price.");
  await finishPart();
  await part(2);
  await typeInto(page, page.getByRole("textbox", { name: "Build answer" }), "Customers times cups per customer.");
  await typeInto(page, page.getByRole("textbox", { name: "Compute answer" }), "5,000 times 2 is 10,000.");
  await typeInto(page, page.getByRole("textbox", { name: "Check answer" }), "Cross-check against the population.");
  await typeInto(page, page.getByRole("textbox", { name: "Final figure" }), "10000");
  await finishPart();
  await part(3);
  await typeInto(page, page.getByRole("textbox", { name: "What the chart shows" }), "Hot drinks fall, cold rise.");
  await activate(page, page.getByRole("button", { name: "Show expected insights" }));
  for (const box of await page.getByRole("checkbox").all()) await activate(page, box, "Space");
  await finishPart();
  await part(4);
  const answer = page.getByRole("textbox", { name: "Answer" });
  for (let i = 0; i < 10; i++) {
    await expect(page.getByTestId("item-count")).toHaveText(`Item ${i + 1} of 10`);
    await expect(answer, `focus on the answer field of item ${i + 1}`).toBeFocused();
    await page.keyboard.type(String(items[i]!.reference));
    await page.keyboard.press("Enter");
  }
  await expect(page.getByTestId("sprint-summary")).toContainText("Right: 10 of 10");
  // REQ-195: focus goes to the summary when the sprint ends; Tab from there, not from where focus was a moment ago
  await expect(page.getByTestId("sprint-summary").locator("p.question")).toBeFocused();
  await finishPart();
  await part(5);
  await typeInto(page, page.getByRole("textbox", { name: "Conclude answer" }), "Recommend capping discounts, because margin fell 18,000 while volume rose.");
  await finishPart();
  await expect(page.getByRole("heading", { name: "Skill map" })).toBeVisible();
  await expect(page.locator("main :focus")).toHaveCount(1);
  await expect(page.getByTestId("weakest")).toContainText("Weakest skills:");
});

test("[REQ-195] focus moves to the new heading on each route change, by keyboard", async ({ page }) => {
  await page.goto("/#/practice");
  for (const name of ["Interview", "Plan", "Rubric", "Sources", "Settings"]) {
    await activate(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }));
    await focusedHeading(page, name === "Plan" ? "Sprint plan" : name);
  }
});

test("[REQ-195] this spec uses no pointer, fill, check or select call", () => {
  const own = readFileSync(new URL(import.meta.url), "utf8")
    .split("\n")
    .filter((l) => !/^\s*\/\//.test(l))
    .join("\n");
  const banned = new RegExp("\\.(" + ["cli" + "ck", "fi" + "ll", "ch" + "eck", "selectOp" + "tion", "dblcli" + "ck", "ho" + "ver", "tap"].join("|") + ")\\(");
  expect(own).not.toMatch(banned);
});

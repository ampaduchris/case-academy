// REQ-198: dictation is offered only where the browser speech recognition interface exists, and dictated text lands
// in the same editable field as typed text. Tested against a mock recogniser (LIM-6), never a real one.
import { expect, test, type Page } from "@playwright/test";

/** A recogniser that does what the browser one does, as far as the app reads it: start, stop, result events. */
const MOCK = () => {
  type Handler = ((e: unknown) => void) | null;
  class Mock {
    static all: Mock[] = [];
    continuous = false;
    interimResults = false;
    lang = "";
    onresult: Handler = null;
    onend: Handler = null;
    onerror: Handler = null;
    listening = false;
    constructor() { Mock.all.push(this); }
    start() { this.listening = true; }
    stop() { this.listening = false; this.onend?.({}); }
    abort() { this.stop(); }
  }
  const w = window as unknown as Record<string, unknown>;
  w.SpeechRecognition = Mock;
  w.webkitSpeechRecognition = Mock;
  /** Say text as a final result, as the engine would. */
  w.__say = (text: string) => {
    const m = Mock.all.at(-1)!;
    m.onresult?.({ resultIndex: 0, results: Object.assign([Object.assign([{ transcript: text }], { isFinal: true })], { length: 1 }) });
  };
  w.__listening = () => Mock.all.some((m) => m.listening);
};

/** Take the interface away, as in a browser or a headless test browser that lacks it. */
const ABSENT = () => {
  const w = window as unknown as Record<string, unknown>;
  Object.defineProperty(w, "SpeechRecognition", { value: undefined, configurable: true });
  Object.defineProperty(w, "webkitSpeechRecognition", { value: undefined, configurable: true });
};

const say = (page: Page, text: string) => page.evaluate((t) => (window as unknown as { __say: (s: string) => void }).__say(t), text);
const listening = (page: Page) => page.evaluate(() => (window as unknown as { __listening: () => boolean }).__listening());

async function startRun(page: Page) {
  await page.goto("/#/interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("button", { name: "Start" }).click();
}

test.describe("recogniser present", () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(MOCK); });

  test("[REQ-198] the interview turn offers Dictate; dictated text lands in the turn field and can be edited and sent", async ({ page }) => {
    await startRun(page);
    const field = page.getByRole("textbox", { name: "Your turn" });
    const dictate = page.getByRole("button", { name: "Dictate", exact: true });
    await expect(dictate).toBeVisible();
    await expect(dictate).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Listening")).toHaveCount(0);
    await dictate.click();
    const stop = page.getByRole("button", { name: "Stop dictating" });
    await expect(stop).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Listening")).toBeVisible();
    expect(await listening(page)).toBe(true);
    await say(page, "what is the objective of the second depot");
    await expect(field).toHaveValue("what is the objective of the second depot");
    await say(page, "and by when");
    await expect(field).toHaveValue("what is the objective of the second depot and by when");
    await stop.click();
    expect(await listening(page)).toBe(false);
    await expect(page.getByText("Listening")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Dictate", exact: true })).toHaveAttribute("aria-pressed", "false");
    // the same field: edit it by typing, then send it
    await field.fill("What is the objective of the second depot?");
    await page.getByRole("button", { name: "Send turn" }).click();
    await expect(page.getByTestId("transcript")).toContainText("Raise annual profit");
  });

  test("[REQ-198] each practice stage answer offers Dictate, into that stage's field", async ({ page }) => {
    await page.goto("/#/practice/c-bike-courier");
    await page.getByRole("button", { name: "Dictate", exact: true }).click();
    await say(page, "the objective is annual profit");
    await expect(page.getByRole("textbox", { name: "Ask answer" })).toHaveValue("the objective is annual profit");
    await page.getByRole("textbox", { name: "Ask answer" }).pressSequentially(" in pounds");
    await expect(page.getByRole("textbox", { name: "Ask answer" })).toHaveValue("the objective is annual profit in pounds");
    await expect(page.getByRole("button", { name: "Show worked key" })).toBeEnabled();
    await page.getByRole("button", { name: "Next stage" }).click();
    await expect(page.getByRole("heading", { name: "Build", exact: true })).toBeVisible();
    expect(await listening(page)).toBe(false);
    await expect(page.getByRole("button", { name: "Dictate", exact: true })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByRole("textbox", { name: "Build answer" })).toHaveValue("");
  });

  test("[REQ-198] dictation works from the keyboard", async ({ page }) => {
    await page.goto("/#/practice/c-bike-courier");
    await page.getByRole("textbox", { name: "Ask answer" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Dictate", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Stop dictating" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Dictate", exact: true })).toBeFocused();
  });
});

test.describe("recogniser absent", () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(ABSENT); });

  test("[REQ-198] no Dictate control and no broken control; typing still works, on every screen that had it", async ({ page }) => {
    await startRun(page);
    await expect(page.getByRole("button", { name: /dictat/i })).toHaveCount(0);
    await expect(page.getByText(/dictat|listening/i)).toHaveCount(0);
    await page.getByRole("textbox", { name: "Your turn" }).fill("What is the objective of the second depot?");
    await page.getByRole("button", { name: "Send turn" }).click();
    await expect(page.getByTestId("transcript")).toContainText("Raise annual profit");
    await page.goto("/#/practice/c-bike-courier");
    await expect(page.getByRole("button", { name: /dictat/i })).toHaveCount(0);
    await page.getByRole("textbox", { name: "Ask answer" }).fill("typed only");
    await expect(page.getByRole("button", { name: "Show worked key" })).toBeEnabled();
    await page.goto("/#/practice/e-town-bread");
    await expect(page.getByRole("button", { name: /dictat/i })).toHaveCount(0);
  });
});

// Keyboard-only helpers for keyboard.spec.ts (REQ-195). Nothing here uses the pointer.
import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The focus ring the design asks for (DESIGN.md 6): a 3 pixel outline on whatever holds focus.
 * Returns a description of the fault, or null when the ring is there or nothing holds focus.
 */
export async function ringFault(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body || el === document.documentElement) return null;
    const c = getComputedStyle(el);
    const name = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.textContent || (el as HTMLInputElement).value || "").trim().slice(0, 30)}"`;
    if (c.outlineStyle === "none" || c.outlineStyle === "hidden") return `${name} has no outline`;
    if (parseFloat(c.outlineWidth) < 3) return `${name} outline is ${c.outlineWidth}`;
    return null;
  });
}

/** Press Tab until `target` holds focus. Every stop on the way must show the ring. */
export async function tabTo(page: Page, target: Locator, max = 120): Promise<void> {
  await expect(target, "the target exists once").toHaveCount(1);
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) {
      expect(await ringFault(page)).toBeNull();
      return;
    }
    await page.keyboard.press("Tab");
    const fault = await ringFault(page);
    expect(fault, `after Tab ${i + 1}`).toBeNull();
  }
  throw new Error(`Tab did not reach ${target} in ${max} presses`);
}

/** Tab to a field and type into it. */
export async function typeInto(page: Page, field: Locator, text: string): Promise<void> {
  await tabTo(page, field);
  await page.keyboard.type(text);
}

/** Tab to a control and press a key on it (Enter for a button or link, Space for a checkbox). */
export async function activate(page: Page, control: Locator, key = "Enter"): Promise<void> {
  await tabTo(page, control);
  await page.keyboard.press(key);
}

/** Select all in the focused field, then type. */
export async function replaceWith(page: Page, field: Locator, text: string): Promise<void> {
  await tabTo(page, field);
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(text);
}

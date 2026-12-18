import { expect, test } from "@playwright/test";

const ROUTES = ["practice", "interview", "plan", "rubric", "sources", "settings"];
const STAGES = ["Ask", "Build", "Compute", "Check", "Conclude"];
const SAY: Record<string, string> = {
  Ask: "What is the objective, and which area is the depot for?",
  Build: "Here is the equation: new deliveries times contribution, minus rent. My hypothesis is that it pays if most deliveries are new.",
  Compute: "£6.50 minus £4.20 is £2.30 a delivery, because that is revenue less cost.",
  Check: "That seems reasonable. With no shift the net would be about £2,450.",
  Conclude: "Open it, because the net is about £1,070 a month. The risk is the shift.",
};

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("[REQ-199] with reduced motion on, nothing animates or transitions and only the clock digits change", async ({ page }) => {
    await page.clock.install();
    for (const route of ROUTES) {
      await page.goto(`/#/${route}`);
      const moving = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll("*")) {
          const c = getComputedStyle(el);
          if (c.animationName !== "none" || parseFloat(c.transitionDuration) > 0 || c.scrollBehavior !== "auto") out.push(el.tagName.toLowerCase());
        }
        return out;
      });
      expect(moving, route).toEqual([]);
    }
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await page.goto("/#/practice/e-town-bread");
    await page.getByRole("radio", { name: "3 minutes" }).check();
    await expect(page.getByTestId("countdown")).toHaveText("03:00");
    await page.clock.runFor(5_000);
    await expect(page.getByTestId("countdown")).toHaveText("02:55");
  });

  test("[REQ-199] the style sheet has no transition, animation or smooth scroll", async ({ page }) => {
    await page.goto("/");
    const css = await page.evaluate(async () => {
      const href = (document.querySelector("link[rel=stylesheet]") as HTMLLinkElement).href;
      return (await fetch(href)).text();
    });
    expect(css).not.toMatch(/transition\s*:|animation\s*:|@keyframes|scroll-behavior\s*:\s*smooth/);
  });
});

test("[REQ-178] a case prompt dots each figure that is an assumption and names them in a line", async ({ page }) => {
  await page.goto("/#/practice/c-bakery-growth");
  const figs = page.locator("p.prompt .fig");
  expect(await figs.count()).toBeGreaterThan(0);
  const line = await page.locator("p.assume").first().textContent();
  expect(line).toMatch(/^Assumption: .+\. Invented for this exercise, not taken from a source\.$/);
  for (const f of await figs.allTextContents()) expect(line).toContain(f);
});

test("[REQ-178] a chart set says its data are invented", async ({ page }) => {
  await page.goto("/#/practice/ch-clinic-waiting");
  await expect(page.locator("figcaption.assume")).toHaveText("Invented data. An assumption, not taken from a source.");
});

test("[REQ-006] each route fits 390 pixels with no sideways scroll, in light and in dark", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const grounds: string[] = [];
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const route of ROUTES) {
      await page.goto(`/#/${route}`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(wide, `${scheme} ${route}`).toBeLessThanOrEqual(0);
    }
    grounds.push(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
  }
  expect(grounds[0]).toBe("rgb(255, 255, 255)");
  expect(grounds[1]).toBe("rgb(14, 21, 18)");
});

test("[REQ-006] no element carries a style attribute", async ({ page }) => {
  for (const route of ROUTES) {
    await page.goto(`/#/${route}`);
    expect(await page.locator("[style]").count(), route).toBe(0);
  }
});

test("[REQ-090] the scorecard marks the words a rule matched, shows its rule text and notes, and filters by dimension", async ({ page }) => {
  await page.goto("/#/practice/c-bike-courier");
  for (const stage of STAGES) {
    await page.getByRole("textbox", { name: `${stage} answer` }).fill(SAY[stage]!);
    await page.getByRole("button", { name: stage === "Conclude" ? "Finish and score" : "Next stage" }).click();
  }
  await expect(page.getByRole("heading", { name: "Scorecard" })).toBeVisible();
  const marks = page.locator("ol.transcript mark");
  expect(await marks.count()).toBeGreaterThan(0);
  expect(await page.locator("ol.transcript .tags li").count()).toBeGreaterThan(0);
  await expect(page.getByText("Typed attempt: Presence uses turn length only.")).toBeVisible();
  await expect(page.locator("ol.scores .why").first()).toContainText(/\S+-\d\s+\S/);
  const button = page.locator("ol.scores button.dim").first();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#scorecard")).toHaveClass(/only/);
  expect(await page.locator("ol.transcript mark.on").count()).toBeGreaterThan(0);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("[REQ-006] a disabled primary button looks disabled, hovered or not (GATE 3.9f-B)", async ({ page }) => {
  await page.goto("/#/interview");
  await page.getByLabel("Item").selectOption({ label: "Bicycle couriers: a second depot" });
  await page.getByRole("button", { name: "Start" }).click();
  const send = page.getByRole("button", { name: "Send turn" });
  await expect(send).toBeDisabled();
  const look = () => send.evaluate((el) => {
    const c = getComputedStyle(el);
    return { ground: c.backgroundColor, edge: c.borderTopStyle, cursor: c.cursor };
  });
  const quiet = await look();
  expect(quiet.edge).toBe("dashed");
  expect(quiet.cursor).toBe("not-allowed");
  const surface = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "probe";
    probe.setAttribute("style", "");
    document.body.append(probe);
    probe.style.background = "var(--surface)";
    const c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  });
  expect(quiet.ground).toBe(surface);
  await send.hover({ force: true });
  expect(await look()).toEqual(quiet);
});

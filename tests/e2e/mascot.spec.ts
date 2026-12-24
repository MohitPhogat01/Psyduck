import { expect, test } from "@playwright/test";
import { seedState, makeEntry } from "../../src/lib/model";

test.use({
  viewport: { width: 390, height: 844 },
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
});

test("Today mascot tilts once, settles, and stops immediately for reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const mascot = page.getByTestId("today-mascot");
  const tilt = page.getByTestId("today-mascot-tilt");
  await expect(mascot).toBeVisible();
  await expect(mascot).toHaveAttribute("aria-hidden", "true");
  const box = await mascot.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(64);
  const angles = await tilt.evaluate(
    (el) =>
      new Promise<number[]>((resolve) => {
        const values: number[] = [];
        const start = performance.now();
        const sample = () => {
          values.push(new DOMMatrix(getComputedStyle(el).transform).b);
          if (performance.now() - start < 1500) requestAnimationFrame(sample);
          else resolve(values);
        };
        sample();
      }),
  );
  expect(Math.max(...angles.map(Math.abs))).toBeGreaterThan(0.025);
  expect(Math.abs(angles.at(-1)!)).toBeLessThan(0.001);
  await page.getByRole("tab", { name: "My things", exact: true }).click();
  await page.getByRole("tab", { name: "Today", exact: true }).click();
  await expect
    .poll(() =>
      tilt.evaluate((el) =>
        Math.abs(new DOMMatrix(getComputedStyle(el).transform).b),
      ),
    )
    .toBeGreaterThan(0.025);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      tilt.evaluate((el) =>
        Math.abs(new DOMMatrix(getComputedStyle(el).transform).b),
      ),
    )
    .toBeLessThan(0.001);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "artifacts/psyduck-today-mobile.png",
    animations: "disabled",
  });
});

test("completion gives a soft pulse, supports Undo, and stays still with reduced motion", async ({
  page,
}) => {
  const state = seedState();
  state.entries = [
    makeEntry("task", { id: "gentle-task", title: "Water plants" }),
  ];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const wash = page.getByTestId("completion-wash-gentle-task");
  const checkbox = page.getByRole("checkbox", {
    name: "Complete Water plants",
    exact: true,
  });
  await expect(wash).toHaveCSS("opacity", "0");
  const samples = await page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const values: number[] = [];
        const start = performance.now();
        (document.querySelector('[role="checkbox"]') as HTMLElement).click();
        const sample = () => {
          const el = document.querySelector(
            '[data-testid="completion-wash-gentle-task"]',
          )!;
          values.push(Number(getComputedStyle(el).opacity));
          if (performance.now() - start < 1100) requestAnimationFrame(sample);
          else resolve(values);
        };
        sample();
      }),
  );
  expect(Math.max(...samples)).toBeGreaterThan(0.2);
  expect(samples.at(-1)).toBe(0);
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(checkbox).toHaveAttribute("aria-checked", "false");
  await expect(wash).toHaveCSS("opacity", "0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await checkbox.click();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
  await expect(wash).toHaveCSS("opacity", "0");
  await page.reload();
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
  await expect(wash).toHaveCSS("opacity", "0");
});

test("mascots appear in selected empty states and leave editing screens clear", async ({
  page,
}) => {
  const state = seedState();
  state.entries = [];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/things");
  await expect(
    page.getByRole("heading", { name: "Saved places", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("empty-mascot")).toHaveCount(1);
  await page.screenshot({
    path: "artifacts/psyduck-empty-items.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Add a thing", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("empty-mascot")).toHaveCount(0);
  await expect(page.getByTestId("today-mascot")).toHaveCount(0);
  await page.goto("/saved");
  await expect(page.getByTestId("empty-mascot")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Add a note", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("empty-mascot")).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toBeVisible();
});

import { test, expect } from "@playwright/test";
import { seedState, medicationSchema } from "../../src/lib/model";

test.use({
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});

for (const width of [320, 360, 390]) {
  test(`phone layouts keep categories, editors and reminder controls readable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.clock.install({ time: new Date("2026-11-26T09:14:00+05:30") });
    const state = seedState("2026-11-26");
    state.settings.water.enabled = true;
    state.settings.medications = [
      medicationSchema.parse({
        id: "morning",
        name: "Morning medicine",
        times: ["09:00"],
        enabled: true,
      }),
    ];
    await page.addInitScript((state) => {
      if (!localStorage.getItem("little-place:v1"))
        localStorage.setItem("little-place:v1", JSON.stringify(state));
    }, state);
    for (const route of [
      "things",
      "locations",
      "plans",
      "health-reminders",
      "editor?kind=thing",
      "editor?kind=note",
    ]) {
      await page.goto(`/${route}`);
      await expect(page.getByRole("button").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (route === "things") {
        const category = page.getByRole("button", {
          name: "Electronics",
          exact: true,
        });
        await expect(category).toBeInViewport();
        const box = await category.boundingBox();
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        expect(box!.height).toBeGreaterThanOrEqual(44);
        await category.click();
        await expect(page.getByTestId("item-card")).toContainText(
          "Camera charger",
        );
        await page.getByRole("button", { name: "All", exact: true }).click();
        await page.clock.runFor(200);
      }
      if (route === "locations") {
        await page
          .getByRole("button", { name: "Home → Bedroom", exact: true })
          .click();
        const input = page.getByRole("textbox", {
          name: "New place name",
          exact: true,
        });
        await expect(input).toBeInViewport();
        await expect(
          page.getByRole("button", { name: "Cancel", exact: true }),
        ).toBeInViewport();
      }
      if (route === "plans") {
        for (const day of ["Monday 23 November", "Sunday 29 November"]) {
          await expect(
            page.getByRole("button", { name: day, exact: true }),
          ).toBeInViewport({ ratio: 1 });
        }
      }
      if (route.startsWith("editor")) {
        const input = page.getByRole("textbox", { name: "Title", exact: true });
        await expect(input).toHaveCSS("font-size", "16px");
        if (route.endsWith("note")) {
          await input.fill("Little things worth remembering");
          await page
            .getByRole("textbox", { name: "Notes", exact: true })
            .fill(
              "The quiet café on the corner.\nThat book everyone keeps mentioning.",
            );
        }
      }
      await page.screenshot({
        path: `artifacts/phone-${width}-${route.replace(/[^a-z]/g, "-")}.png`,
      });
      if (route === "health-reminders") {
        const delivery = page.getByTestId("notification-delivery");
        await delivery.scrollIntoViewIfNeeded();
        await page.screenshot({
          path: `artifacts/phone-${width}-notification-details.png`,
        });
        await page
          .getByRole("button", { name: "Notification details", exact: true })
          .click();
        await expect(delivery).toContainText("To receive alerts");
      }
    }
  });
}

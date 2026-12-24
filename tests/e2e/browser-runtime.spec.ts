import { test, expect } from "@playwright/test";
import { seedState } from "../../src/lib/model";

test.use({
  viewport: { width: 320, height: 740 },
  reducedMotion: "no-preference",
});

test("icons and animations render without browser errors or native-driver warnings", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" ||
      /non-boolean|useNativeDriver/.test(message.text())
    )
      errors.push(message.text());
  });
  for (const route of [
    "/",
    "/things",
    "/saved",
    "/plans",
    "/settings",
    "/locations",
    "/health-reminders",
    "/editor?kind=note",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("button").first()).toBeVisible();
    await expect(page.locator("svg[accessible]")).toHaveCount(0);
    if (route === "/things") {
      const settings = page.getByRole("button", {
        name: "Settings and reminders",
        exact: true,
      });
      await expect(settings.locator("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      await page
        .getByRole("button", { name: "Electronics", exact: true })
        .click();
      await expect(page.getByTestId("item-card")).toContainText(
        "Camera charger",
      );
    }
  }
  await expect(page.getByTestId("writing-glow")).toHaveCSS("opacity", "1");
  expect(errors).toEqual([]);
});

test("long categories wrap without squeezing item icons out of their cards", async ({
  page,
}) => {
  const state = seedState();
  const category = "Travel documents and important family paperwork";
  state.entries.find((entry) => entry.kind === "thing")!.category = category;
  await page.addInitScript(
    (state) => localStorage.setItem("little-place:v1", JSON.stringify(state)),
    state,
  );
  await page.goto("/things");
  await page.getByRole("button", { name: category, exact: true }).click();
  const card = page.getByTestId("item-card");
  await expect(card).toHaveCount(1);
  await card.scrollIntoViewIfNeeded();
  const icon = card.locator("svg").first();
  const iconBox = await icon.boundingBox();
  const label = card.getByText(category, { exact: true });
  const labelBox = await label.boundingBox();
  const cardBox = await card.boundingBox();
  expect(iconBox!.width).toBe(22);
  expect(labelBox!.x).toBeGreaterThan(iconBox!.x + iconBox!.width);
  expect(labelBox!.x + labelBox!.width).toBeLessThan(
    cardBox!.x + cardBox!.width,
  );
  await page.screenshot({ path: "artifacts/category-wrap-mobile.png" });
});

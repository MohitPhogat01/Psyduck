import { Page } from "@playwright/test";
export async function pickTime(page: Page, label: string, time: string) {
  await page.getByRole("button", { name: new RegExp(`^${label}:`) }).click();
  const [h, m] = time.split(":").map(Number);
  const period = page.getByRole("combobox", {
    name: `${label} period`,
    exact: true,
  });
  const twelve = (await period.count()) > 0;
  await page
    .getByRole("combobox", { name: `${label} hour`, exact: true })
    .selectOption(String(twelve ? h % 12 || 12 : h));
  await page
    .getByRole("combobox", { name: `${label} minute`, exact: true })
    .selectOption(String(m));
  if (twelve) await period.selectOption(h >= 12 ? "PM" : "AM");
  await page.getByRole("button", { name: "Set time", exact: true }).click();
}

import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("app artwork and the exported favicon retain transparent backgrounds", async ({
  page,
}) => {
  await page.goto("/");
  const favicon = page
    .locator('link[rel="icon"], link[rel="shortcut icon"]')
    .first();
  const href = await favicon.getAttribute("href");
  expect(href).toBeTruthy();
  const response = await page.request.get(href!);
  expect(response.ok()).toBe(true);
  const images = [
    ["exported favicon", "image/x-icon", await response.body()],
    ["app icon", "image/png", await readFile("assets/icon.png")],
    ["favicon PNG", "image/png", await readFile("assets/favicon.png")],
  ] as const;
  for (const [name, mime, bytes] of images) {
    const alpha = await page.evaluate(
      async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        let clear = 0;
        let opaque = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] === 0) clear++;
          if (data[i] === 255) opaque++;
        }
        return { corner: data[3], clear: clear / (data.length / 4), opaque };
      },
      `data:${mime};base64,${bytes.toString("base64")}`,
    );
    expect(alpha.corner, name).toBe(0);
    expect(alpha.clear, name).toBeGreaterThan(0.4);
    expect(alpha.opaque, name).toBeGreaterThan(100);
  }
});

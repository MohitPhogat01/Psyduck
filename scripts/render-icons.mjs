import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";

// Package the user's original artwork at each platform's required size.
// This does not crop, rotate, redraw, or generate the character.
const source = await readFile("assets/psyduck-source.png");
const imageUrl = `data:image/png;base64,${source.toString("base64")}`;
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
});
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const render = async (path, size, coverage, background) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html><html><head><style>
      html,body{margin:0;width:100%;height:100%;background:${background}}
      body{display:flex;align-items:center;justify-content:center}
      img{display:block;width:${coverage}%;height:${coverage}%;object-fit:contain}
      </style></head><body><img alt="Psyduck" src="${imageUrl}"></body></html>`);
    await page.locator("img").evaluate((img) => img.decode());
    return page.screenshot({ path, omitBackground: background === "transparent" });
  };
  await render("assets/icon.png", 1024, 86, "transparent");
  await render("assets/android-icon-foreground.png", 1024, 62, "transparent");
  const favicon = await render("assets/favicon.png", 64, 90, "transparent");
  const icoHeader = Buffer.alloc(22);
  icoHeader.writeUInt16LE(1, 2);
  icoHeader.writeUInt16LE(1, 4);
  icoHeader.writeUInt8(64, 6);
  icoHeader.writeUInt8(64, 7);
  icoHeader.writeUInt16LE(1, 10);
  icoHeader.writeUInt16LE(32, 12);
  icoHeader.writeUInt32LE(favicon.length, 14);
  icoHeader.writeUInt32LE(icoHeader.length, 18);
  await writeFile("assets/favicon.ico", Buffer.concat([icoHeader, favicon]));
  console.log("Packaged Psyduck icons from the supplied PNG; artwork and pose unchanged.");
} finally {
  await browser.close();
}

import { test, expect, type Page } from "@playwright/test";
import { addDays } from "../../src/lib/model";
import { emptyCycle, type CycleData } from "../../src/lib/cycle/model";
const pass = "my private cycle journal";
const pin = "0427";
test.use({
  viewport: { width: 390, height: 844 },
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});
async function create(page: Page) {
  await page.goto("/my-cycle");
  await expect(
    page.getByRole("button", {
      name: "Passphrase",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Create a PIN", exact: true })
    .fill(pin);
  await page
    .getByRole("textbox", { name: "Confirm PIN", exact: true })
    .fill(pin);
  await page
    .getByRole("button", { name: "Create private journal", exact: true })
    .click();
  await expect(page.getByTestId("cycle-calendar")).toBeVisible();
}
async function unlock(page: Page, phrase = pin, legacy = false) {
  await page
    .getByRole("textbox", {
      name: legacy ? "Old passphrase" : "PIN",
      exact: true,
    })
    .fill(phrase);
  await page
    .getByRole("button", { name: "Unlock My cycle", exact: true })
    .click();
}
async function seed(page: Page, data: CycleData) {
  await page.evaluate(
    async ({ data, pass }) => {
      const encode = (v: Uint8Array) =>
        btoa(Array.from(v, (b) => String.fromCharCode(b)).join(""));
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const material = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(pass),
        "PBKDF2",
        false,
        ["deriveKey"],
      );
      const key = await crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
        material,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt"],
      );
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        new TextEncoder().encode(JSON.stringify(data)),
      );
      localStorage.setItem(
        "psyduck:cycle:v1",
        JSON.stringify({
          version: 1,
          iterations: 600000,
          salt: encode(salt),
          iv: encode(iv),
          ciphertext: encode(new Uint8Array(encrypted)),
        }),
      );
    },
    { data, pass },
  );
  await page.reload();
  await unlock(page, pass, true);
  await expect(page.getByTestId("cycle-calendar")).toBeVisible();
}

test("cycle journal encrypts records, persists, locks, and rejects the wrong PIN", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-24T18:00:00+05:30") });
  await create(page);
  await page.getByRole("button", { name: "Log period", exact: true }).click();
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(page.getByTestId("cycle-day-2026-11-24")).toHaveAttribute(
    "aria-label",
    /Period, recorded/,
  );
  await page.getByRole("button", { name: "Log this day", exact: true }).click();
  await page.getByRole("button", { name: "Cramps", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Private note", exact: true })
    .fill("secret-cycle-note-7531");
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(
    page.getByText("secret-cycle-note-7531", { exact: true }),
  ).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain("secret-cycle-note-7531");
  expect(stored).not.toContain(pass);
  expect(
    JSON.parse(
      await page.evaluate(() => localStorage.getItem("psyduck:cycle:v1")!),
    ).ciphertext.length,
  ).toBeGreaterThan(100);
  await page.reload();
  await expect(page.getByTestId("cycle-calendar")).toHaveCount(0);
  await unlock(page, "9999");
  await expect(page.getByRole("alert")).toContainText("Couldn’t unlock");
  await unlock(page);
  await expect(
    page.getByText("secret-cycle-note-7531", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lock", exact: true }).click();
  await expect(
    page.getByText("secret-cycle-note-7531", { exact: true }),
  ).toHaveCount(0);
});

test("continuous cycle bands distinguish estimates and recorded days at phone and desktop sizes", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-24T18:00:00+05:30") });
  await create(page);
  const data = emptyCycle();
  data.estimates = true;
  data.periods = ["2026-08-20", "2026-09-17", "2026-10-15", "2026-11-12"].map(
    (start, i) => ({ id: String(i), start, end: addDays(start, 4) }),
  );
  await seed(page, data);
  await expect(page.getByTestId("cycle-day-2026-11-14")).toHaveAttribute(
    "aria-label",
    /Period, recorded/,
  );
  await expect(page.getByTestId("cycle-day-2026-11-20")).toHaveAttribute(
    "aria-label",
    /Follicular, estimated/,
  );
  await expect(page.getByTestId("cycle-day-2026-11-26")).toHaveAttribute(
    "aria-label",
    /Around ovulation, estimated/,
  );
  await expect(page.getByTestId("cycle-day-2026-11-30")).toHaveAttribute(
    "aria-label",
    /Luteal, estimated/,
  );
  await expect(page.getByTestId("cycle-day-2026-11-20")).toHaveCSS(
    "border-top-style",
    "dashed",
  );
  await page.screenshot({ path: "artifacts/cycle-calendar-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(
    page.getByRole("button", { name: "Back from my cycle", exact: true }),
  ).toHaveCount(1);
  await expect
    .poll(
      async () =>
        (await page.getByTestId("cycle-calendar").boundingBox())?.width,
    )
    .toBeGreaterThan(500);
  await page.screenshot({ path: "artifacts/cycle-calendar-desktop.png" });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await page.screenshot({ path: "artifacts/cycle-calendar-small.png" });
  await page
    .getByRole("switch", { name: "Show estimated phases", exact: true })
    .click();
  await expect(page.getByTestId("cycle-day-2026-11-26")).not.toHaveAttribute(
    "aria-label",
    /estimated/,
  );
  await expect(page.getByTestId("cycle-day-2026-11-14")).toHaveAttribute(
    "aria-label",
    /recorded/,
  );
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete period", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Edit dates", exact: true }),
  ).toHaveCount(3);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit dates", exact: true }),
  ).toHaveCount(4);
});

test("cycle privacy controls require explicit export and deletion and ordinary backups exclude records", async ({
  page,
}) => {
  await create(page);
  await page.getByRole("button", { name: "Log this day", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Private note", exact: true })
    .fill("private-export-note");
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  await page
    .getByRole("switch", { name: "Show cycle shortcut on Today", exact: true })
    .click();
  await page
    .getByRole("switch", { name: "Cycle daily reminder", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save check-in", exact: true })
    .click();
  await expect(
    page.getByText("Check-in preference saved. Alerts need the phone app.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Export cycle history", exact: true })
    .click();
  await expect(
    page.getByText(
      "This file contains your private dates and notes. Only export it to somewhere you trust.",
      { exact: true },
    ),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export unencrypted copy", exact: true })
    .click();
  expect((await downloadPromise).suggestedFilename()).toBe(
    "my-cycle-history.json",
  );
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Open My cycle", exact: true }),
  ).toBeVisible();
  const regular = await page.evaluate(() =>
    localStorage.getItem("little-place:v1"),
  );
  expect(regular).not.toContain("private-export-note");
  await page
    .getByRole("button", { name: "Open My cycle", exact: true })
    .click();
  await expect(page.getByTestId("cycle-calendar")).toHaveCount(0);
  await unlock(page);
  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete cycle data", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete all cycle data", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Create private journal", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("psyduck:cycle:v1")),
  ).toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem("psyduck:cycle-shortcut")),
  ).toBeNull();
});

test("failed cycle writes keep the form open, and backgrounding hides private records", async ({
  page,
}) => {
  await create(page);
  await page.getByRole("button", { name: "Log this day", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Private note", exact: true })
    .fill("keep-this-private-draft");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    (
      window as typeof window & { restoreCycleStorage?: () => void }
    ).restoreCycleStorage = () => {
      Storage.prototype.setItem = original;
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === "psyduck:cycle:v1")
        throw new Error("Storage is full. Free some space and try again.");
      return original.call(this, key, value);
    };
  });
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Storage is full");
  await expect(
    page.getByRole("textbox", { name: "Private note", exact: true }),
  ).toHaveValue("keep-this-private-draft");
  await page.evaluate(() =>
    (
      window as typeof window & { restoreCycleStorage?: () => void }
    ).restoreCycleStorage?.(),
  );
  await page.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(
    page.getByText("keep-this-private-draft", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      value: "hidden",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByTestId("cycle-calendar")).toHaveCount(0);
  await expect(
    page.getByText("keep-this-private-draft", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Unlock My cycle", exact: true }),
  ).toBeVisible();
});

test("four-digit PIN supports leading zeros, rejects invalid input and unlocks after reload", async ({
  page,
}) => {
  await page.goto("/my-cycle");
  const pin = page.getByRole("textbox", { name: "Create a PIN", exact: true });
  const confirm = page.getByRole("textbox", {
    name: "Confirm PIN",
    exact: true,
  });
  await pin.fill("123");
  await confirm.fill("123");
  await page
    .getByRole("button", { name: "Create private journal", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("exactly four digits");
  await pin.fill("0123");
  await confirm.fill("0123");
  await page
    .getByRole("button", { name: "Create private journal", exact: true })
    .click();
  await expect(page.getByTestId("cycle-calendar")).toBeVisible();
  await page.reload();
  await page.getByRole("textbox", { name: "PIN", exact: true }).fill("9999");
  await page
    .getByRole("button", { name: "Unlock My cycle", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Check your PIN");
  await page.getByRole("textbox", { name: "PIN", exact: true }).fill("0123");
  await page
    .getByRole("button", { name: "Unlock My cycle", exact: true })
    .click();
  await expect(page.getByTestId("cycle-calendar")).toBeVisible();
});

test("legacy passphrase journal can change to PIN without losing data or subsequent edits", async ({
  page,
}) => {
  await create(page);
  const data = emptyCycle();
  data.logs = [
    {
      date: "2026-11-01",
      flow: "Light",
      symptoms: [],
      mood: "Good",
      energy: "Steady",
      note: "Keep this private entry",
    },
  ];
  await seed(page, data);
  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  await page.getByRole("button", { name: "Change PIN", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Create a PIN", exact: true })
    .fill("0420");
  await page
    .getByRole("textbox", { name: "Confirm PIN", exact: true })
    .fill("0420");
  const originalEnvelope = await page.evaluate(() =>
    localStorage.getItem("psyduck:cycle:v1"),
  );
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    (
      window as unknown as { restoreCycleStorage: () => void }
    ).restoreCycleStorage = () => {
      Storage.prototype.setItem = original;
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === "psyduck:cycle:v1") throw new Error("Storage unavailable");
      return original.call(this, key, value);
    };
  });
  await page.getByRole("button", { name: "Save PIN", exact: true }).click();
  await expect(
    page.getByText("Storage unavailable", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("psyduck:cycle:v1")),
  ).toBe(originalEnvelope);
  await page.evaluate(() =>
    (
      window as unknown as { restoreCycleStorage: () => void }
    ).restoreCycleStorage(),
  );
  await page.getByRole("button", { name: "Save PIN", exact: true }).click();
  await expect(
    page.getByText("PIN updated. Your records are unchanged."),
  ).toBeVisible();
  // A subsequent save must use the replacement key, not the old passphrase key.
  await page
    .getByRole("button", { name: "Save check-in", exact: true })
    .click();
  await expect(
    page.getByText("Check-in preference saved. Alerts need the phone app."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lock", exact: true }).click();
  await page.getByRole("textbox", { name: "PIN", exact: true }).fill("0420");
  await page
    .getByRole("button", { name: "Unlock My cycle", exact: true })
    .click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Edit log", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Private note", exact: true }),
  ).toHaveValue("Keep this private entry");
});

test("sample calendar is editable and never writes to the real journal", async ({
  page,
}) => {
  await page.goto("/my-cycle");
  await page.getByRole("button", { name: "Try demo", exact: true }).click();
  await expect(
    page.getByText("Demo · Sample data", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("cycle-calendar")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("psyduck:cycle:v1")),
  ).toBeNull();
  await page.screenshot({
    path: "artifacts/cycle-demo-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "artifacts/cycle-demo-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Exit demo", exact: true }).click();
  await create(page);
  await page.getByRole("button", { name: "Lock", exact: true }).click();
  const original = await page.evaluate(() =>
    localStorage.getItem("psyduck:cycle:v1"),
  );
  await page.getByRole("button", { name: "Try demo", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit dates", exact: true }),
  ).toHaveCount(5);
  await page
    .getByRole("button", { name: "Delete period", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Edit dates", exact: true }),
  ).toHaveCount(4);
  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  await expect(page.getByText("Just a preview", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save check-in", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Leave demo", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("psyduck:cycle:v1")),
  ).toBe(original);
  await unlock(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(
    page.getByText("No period dates yet.", { exact: true }),
  ).toBeVisible();
});

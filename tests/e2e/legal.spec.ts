import { test, expect } from "./fixtures";

test("footer links to every legal page and each one names the company details", async ({ page }) => {
  for (const [label, path, h1] of [
    ["Общи условия", "/terms", "Общи условия"],
    ["Поверителност", "/privacy", "Поверителност"],
    ["Бисквитки", "/cookies", "Бисквитки"],
  ]) {
    await page.goto("/about");
    await page.getByRole("contentinfo").getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    if (path !== "/cookies") await expect(page.getByText("ЕИК", { exact: true })).toBeVisible();
  }
});

test("every contents link on the legal pages points to a section", async ({ page }) => {
  for (const path of ["/terms", "/privacy", "/cookies"]) {
    await page.goto(path);
    const links = page.getByRole("navigation", { name: "Съдържание" }).getByRole("link");
    expect(await links.count()).toBeGreaterThan(2);
    for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) {
      await expect(page.locator(href)).toHaveCount(1);
    }
  }
});

test("forms link to the terms and the privacy policy", async ({ page }) => {
  for (const path of ["/reservations", "/kegs", "/register"]) {
    await page.goto(path);
    const main = page.getByRole("main");
    await expect(main.locator('a[href="/terms"]'), path).toHaveCount(1);
    await expect(main.locator('a[href="/privacy"]'), path).toHaveCount(1);
  }
  await page.goto("/contact");
  await expect(page.getByRole("main").locator('a[href="/privacy"]')).toHaveCount(1);
});

test("cookies page reopens the choice, and refusing keeps Google Maps away", async ({ page }) => {
  await page.goto("/cookies");
  await page.getByRole("main").getByRole("button", { name: "Настройки на бисквитките" }).click();
  const banner = page.getByRole("dialog", { name: "Бисквитки" });
  await banner.getByRole("button", { name: "Само необходимите" }).click();
  await expect(banner).toBeHidden();
  await page.goto("/contact");
  await expect(page.getByRole("button", { name: /Покажи картата/ })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

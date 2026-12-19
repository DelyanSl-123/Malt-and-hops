import { test, expect } from "./fixtures";

test("mobile menu opens and navigates", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Отвори менюто" }).click();
  await page.getByRole("navigation", { name: "Мобилна навигация" }).getByRole("link", { name: "Кегове" }).click();
  await expect(page).toHaveURL(/\/kegs/);
});

test("mobile beer filters open in a drawer", async ({ page }) => {
  await page.goto("/beers");
  await page.getByRole("button", { name: /Филтри/ }).first().click();
  const drawer = page.getByRole("dialog", { name: "Филтри" });
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Затвори" }).click();
  await expect(drawer).toBeHidden();
});

test("page has no horizontal scroll", async ({ page }) => {
  for (const path of ["/", "/beers", "/events", "/kegs", "/reservations"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

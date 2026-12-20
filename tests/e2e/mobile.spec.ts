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

const NARROW_PAGES = [
  "/", "/beers", "/breweries", "/events", "/gallery", "/kegs", "/reservations",
  "/contact", "/about", "/login", "/register", "/privacy", "/cookies",
];

for (const width of [320, 360, 412]) {
  test(`page has no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of NARROW_PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      // html has overflow-x: clip as a safety net; switch it off so real overflow still fails here.
      const overflow = await page.evaluate(() => {
        document.documentElement.style.overflowX = "visible";
        return document.documentElement.scrollWidth - document.documentElement.clientWidth;
      });
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

test("profile icon goes straight to login, not through the menu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Вход / регистрация" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole("button", { name: "Отвори менюто" }).click();
  const menu = page.getByRole("navigation", { name: "Мобилна навигация" });
  await expect(menu.getByRole("link", { name: "Кегове" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Вход|профил/i })).toHaveCount(0);
});

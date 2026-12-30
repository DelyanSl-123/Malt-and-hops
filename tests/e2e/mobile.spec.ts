import { test, expect, login } from "./fixtures";
import type { Page } from "@playwright/test";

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

/** Page overflow with the html/body overflow-x: clip safety net switched off, so real overflow still fails. */
async function sidewaysOverflow(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  return page.evaluate(() => {
    document.documentElement.style.overflowX = "visible";
    document.body.style.overflowX = "visible";
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
}

for (const width of [320, 360, 412]) {
  test(`page has no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of NARROW_PAGES) {
      expect(await sidewaysOverflow(page, path), path).toBeLessThanOrEqual(0);
    }
  });
}

test("swipe rows scroll sideways only, never up and down", async ({ page }) => {
  for (const path of ["/", "/events"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const rows = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("body *"))
        .filter((el) => getComputedStyle(el).overflowX === "auto" && el.scrollWidth > el.clientWidth)
        .map((el) => ({ cls: el.className.slice(0, 40), y: getComputedStyle(el).overflowY, extra: el.scrollHeight - el.clientHeight })),
    );
    expect(rows.length, path).toBeGreaterThan(0);
    for (const r of rows) expect(r.y === "hidden" || r.extra <= 0, `${path} ${r.cls}`).toBe(true);
  }
});

const ADMIN_PAGES = [
  "/admin", "/admin/reservations", "/admin/keg-requests", "/admin/messages", "/admin/beers", "/admin/beers/beer-1",
  "/admin/events", "/admin/gallery", "/admin/reviews", "/admin/breweries", "/admin/keg-packages", "/admin/users",
  "/admin/settings", "/admin/audit", "/account", "/account/security",
];

test("admin panel and account pages have no horizontal scroll at 360px", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, "admin@demo.bg");
  for (const path of ADMIN_PAGES) {
    expect(await sidewaysOverflow(page, path), path).toBeLessThanOrEqual(0);
  }
});

test("profile icon goes straight to login, not through the menu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Вход / регистрация" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole("button", { name: "Отвори менюто" }).click();
  const menu = page.getByRole("navigation", { name: "Мобилна навигация" });
  await expect(menu.getByRole("link", { name: "Кегове" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Вход|профил/i })).toHaveCount(0);
});

test("menu labels fit in their tiles at 360px and the current page is marked", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/events");
  await page.getByRole("button", { name: "Отвори менюто" }).click();
  const menu = page.getByRole("navigation", { name: "Мобилна навигация" });
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Събития");
  const clipped = await menu.locator("ul a").evaluateAll((links) =>
    links
      .filter((a) => a.querySelector("span")!.getBoundingClientRect().right > a.getBoundingClientRect().right - 8 || a.querySelector("span")!.scrollWidth > a.querySelector("span")!.clientWidth)
      .map((a) => a.textContent),
  );
  expect(clipped).toEqual([]);
});

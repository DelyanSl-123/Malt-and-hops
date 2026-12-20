import { test, expect, login } from "./fixtures";

const adminNav = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Админ навигация" });

test("guests are sent to login from the admin panel and the account page", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill("admin@demo.bg");
  await page.locator("#password").fill("wrong-password");
  await page.getByRole("button", { name: "Вход", exact: true }).click();
  await expect(page.getByText("Грешен имейл или парола.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("admin sees every section and can change a beer price", async ({ page }) => {
  await login(page, "admin@demo.bg");
  await expect(page).toHaveURL(/\/admin$/);
  for (const name of ["Резервации", "Заявки за кегове", "Пивоварни", "Пакети кегове", "Потребители", "Настройки"]) {
    await expect(adminNav(page).getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  await page.goto("/admin/beers/beer-1");
  await page.locator("#price_eur").fill("4.80");
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/\/admin\/beers\?saved=1/);
  await expect(page.getByText("€4.80").or(page.getByText("4,80 €")).first()).toBeVisible();

  // put the price back so other tests see the seed data
  await page.goto("/admin/beers/beer-1");
  await page.locator("#price_eur").fill("4.50");
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/saved=1/);
});

test("staff works with reservations but cannot open admin-only sections", async ({ page }) => {
  await login(page, "staff@demo.bg");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(adminNav(page).getByRole("link", { name: /Резервации/ })).toBeVisible();
  await expect(adminNav(page).getByRole("link", { name: /Потребители/ })).toHaveCount(0);
  await expect(adminNav(page).getByRole("link", { name: /Настройки/ })).toHaveCount(0);
  for (const path of ["/admin/users", "/admin/settings", "/admin/breweries", "/admin/keg-packages"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/no-access/);
  }
});

test("staff can edit and hide a review, and the home page follows", async ({ page }) => {
  await login(page, "staff@demo.bg");
  await adminNav(page).getByRole("link", { name: /Отзиви/ }).click();
  await expect(page).toHaveURL(/\/admin\/reviews$/);
  await page.goto("/admin/reviews/rv-1");
  await page.getByLabel("Показва се на сайта").uncheck();
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/\/admin\/reviews\?saved=1/);
  await page.goto("/");
  await expect(page.getByText("Невена Стоянова")).toHaveCount(0);

  // publish it again so other tests see the seed data
  await page.goto("/admin/reviews/rv-1");
  await page.getByLabel("Показва се на сайта").check();
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/saved=1/);
});

test("client gets a profile with own bookings and no admin access", async ({ page }) => {
  await login(page, "client@demo.bg");
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Иван");
  await expect(page.getByRole("heading", { name: "Моите резервации" })).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/account$/);
  await page.goto("/reservations");
  await expect(page.locator("#name")).toHaveValue("Иван Петров");
});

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

test("admin can open the public site's pages from the panel, also on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "admin@demo.bg");
  await expect(page).toHaveURL(/\/admin$/);
  const site = page.getByRole("navigation", { name: "Страници на сайта" });
  await expect(site.getByRole("link", { name: "Начало" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Към сайта" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Изход" })).toBeVisible();
  await page.getByRole("link", { name: "Моят профил" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText("admin@demo.bg").first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/admin$/);
  await site.getByRole("link", { name: "Бири" }).click();
  await expect(page).toHaveURL(/\/beers$/);
  // the header's profile icon leads back to the panel
  await page.getByRole("link", { name: /Профил/ }).first().click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("admin can sign out from the panel on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "admin@demo.bg");
  await page.getByRole("button", { name: "Изход" }).click();
  await expect(page).not.toHaveURL(/\/admin/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("client sees what the keg request status means and can cancel it", async ({ page }) => {
  await login(page, "client@demo.bg");
  const kegs = page.locator("section", { has: page.getByRole("heading", { name: "Заявки за кегове" }) });
  const card = kegs.getByRole("listitem").first();
  await expect(card).toContainText("Нова");
  await expect(card).toContainText("Ще ти се обадим");
  page.once("dialog", (d) => d.accept());
  await card.getByRole("button", { name: "Откажи" }).click();
  await expect(card).toContainText("Отказана");
  await expect(card).toContainText("Заявката е отказана и затворена.");
  await expect(card.getByRole("button", { name: "Откажи" })).toHaveCount(0);
});

test("staff must confirm before closing a keg request, and a closed request cannot change", async ({ page }) => {
  await login(page, "staff@demo.bg");
  await page.goto("/admin/keg-requests");
  const name = "Статус на заявката на Мартин Колев";
  const select = page.getByRole("combobox", { name });
  // Dismissing the question keeps the request open.
  page.once("dialog", (d) => d.dismiss());
  await select.selectOption("delivered");
  await expect(select).not.toHaveValue("delivered");
  // Accepting closes it: the select turns into a read-only badge.
  page.once("dialog", (d) => {
    expect(d.message()).toContain("няма да може да се променя");
    d.accept();
  });
  await select.selectOption("delivered");
  await page.reload();
  await expect(page.getByRole("combobox", { name })).toHaveCount(0);
  await expect(page.getByText("Затворена").first()).toBeVisible();
});

test("admin must confirm before a user's role changes", async ({ page }) => {
  test.setTimeout(90_000); // signing in may wait for the next two-factor code
  await login(page, "admin@demo.bg");
  await page.goto("/admin/users");
  const select = page.getByRole("combobox", { name: "Роля на Иван Петров" });
  const dialog = page.getByRole("dialog", { name: "Смяна на роля" });

  // Cancel and Escape both keep the old role.
  await select.selectOption("staff");
  await expect(dialog).toContainText("Иван Петров: от Клиент на Служител.");
  await expect(dialog.getByRole("button", { name: "Отказ" })).toBeFocused();
  await dialog.getByRole("button", { name: "Отказ" }).click();
  await expect(dialog).toBeHidden();
  await expect(select).toHaveValue("client");
  await select.selectOption("admin");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(select).toHaveValue("client");

  // Confirming saves it; then the role goes back so other tests see the seed data.
  for (const role of ["staff", "client"]) {
    await select.selectOption(role);
    await dialog.getByRole("button", { name: "Смени ролята" }).click();
    await expect(dialog).toBeHidden();
    await expect(select).toBeEnabled();
    await page.reload();
    await expect(select).toHaveValue(role);
  }
});

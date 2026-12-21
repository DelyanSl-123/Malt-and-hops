import { test, expect, login } from "./fixtures";

// Own client address, so these extra sign-ins don't use up the login limit per IP of the other tests.
const OWN_IP = { "x-forwarded-for": "203.0.113.70" };

// The dot on the header's profile icon means "something new to check", not "signed in".
const dot = (page: import("@playwright/test").Page) => page.getByTestId("account-news-dot");

test("guests see no dot on the profile icon", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Вход / регистрация" })).toBeVisible();
  await expect(dot(page)).toHaveCount(0);
});

test("staff see the dot while requests wait; a client sees it after the bar changes their request, until the profile", async ({ browser }) => {
  const clientCtx = await browser.newContext({ extraHTTPHeaders: OWN_IP });
  await clientCtx.addInitScript(() => {
    sessionStorage.setItem("age-ok", "1");
    localStorage.setItem("cookie-consent", "necessary");
  });
  const client = await clientCtx.newPage();
  await login(client, "client@demo.bg");
  await client.goto("/");
  await expect(client.getByRole("link", { name: /^Профил:/ })).toBeVisible();
  await expect(dot(client)).toHaveCount(0);

  // Staff confirms (or reopens) the client's reservation.
  const staffCtx = await browser.newContext({ extraHTTPHeaders: OWN_IP });
  await staffCtx.addInitScript(() => sessionStorage.setItem("age-ok", "1"));
  const staff = await staffCtx.newPage();
  await login(staff, "staff@demo.bg");
  // Staff: the dot shows while new requests wait in the panel (the demo data always has the new keg request k-1).
  await staff.goto("/");
  await expect(dot(staff)).toBeVisible();
  await staff.goto("/admin/reservations");
  const select = staff.getByRole("combobox", { name: "Статус на резервацията на Иван Петров" });
  const next = (await select.inputValue()) === "confirmed" ? "cancelled" : "confirmed";
  await select.selectOption(next);
  await expect(select).toBeEnabled();
  await staffCtx.close();

  await client.goto("/beers");
  await expect(dot(client)).toBeVisible();
  await expect(client.getByRole("link", { name: /има нещо ново/ })).toBeVisible();

  await client.getByRole("link", { name: /^Профил:/ }).click();
  await expect(client).toHaveURL(/\/account$/);
  await client.goto("/");
  await expect(client.getByRole("link", { name: /^Профил:/ })).toBeVisible();
  await expect(dot(client)).toHaveCount(0);
  await clientCtx.close();
});


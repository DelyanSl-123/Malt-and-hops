import { test, expect } from "./fixtures";

// Registration field checks (demo mode: no Supabase, accounts live in memory).

test("shows each field's error when the visitor leaves it, and clears it once fixed", async ({ page }) => {
  await page.goto("/register");
  const name = page.locator("#full_name");
  await name.fill("Иван");
  await name.blur();
  await expect(page.locator("#full_name-error")).toHaveText("Въведи име и фамилия.");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await name.fill("Иван Петров");
  await expect(page.locator("#full_name-error")).toHaveCount(0);

  await page.locator("#phone").fill("123");
  await page.locator("#phone").blur();
  await expect(page.locator("#phone-error")).toContainText("Въведи валиден телефон");

  await page.locator("#email").fill("ivan@");
  await page.locator("#email").blur();
  await expect(page.locator("#email-error")).toContainText("валиден имейл");
});

test("password rules are visible before typing and update live", async ({ page }) => {
  await page.goto("/register");
  const rules = page.getByRole("list", { name: "Изисквания за паролата" });
  await expect(rules).toContainText("Поне 12 знака (сега: 0)");
  await page.locator("#password").fill("кратка");
  await expect(rules).toContainText("(сега: 6)");
  await page.locator("#password").blur();
  await expect(page.locator("#password-error")).toHaveText("Паролата трябва да е поне 12 знака.");
  await page.locator("#password").fill("тъмна бира в петък");
  await expect(page.locator("#password-error")).toHaveCount(0);

  // Show / hide
  await expect(page.locator("#password")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Покажи паролата" }).first().click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");

  await page.locator("#password_confirm").fill("друга");
  await page.locator("#password_confirm").blur();
  await expect(page.locator("#password_confirm-error")).toHaveText("Паролите не съвпадат.");
});

test("submit with errors is stopped in the browser and focuses the first wrong field", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Създай профил" }).click();
  await expect(page.locator("#full_name")).toBeFocused();
  await expect(page.locator("#adult-error")).toHaveText("Регистрацията е само за пълнолетни.");
  await expect(page).toHaveURL(/\/register/);
});

test("the server refuses a weak password even if the browser check is skipped", async ({ page }) => {
  await page.goto("/register");
  // Bypass the live check by removing the form's submit handler: post straight to the server action.
  await page.locator("#full_name").fill("Иван Петров");
  await page.locator("#phone").fill("0888 123 456");
  await page.locator("#email").fill("weak@example.com");
  await page.locator("#password").fill("password123");
  await page.locator("#password_confirm").fill("password123");
  await page.locator("input[name=adult]").check();
  await page.evaluate(() => {
    const form = document.querySelector("form")!;
    form.addEventListener("submit", (e) => e.stopImmediatePropagation(), { capture: true });
    form.requestSubmit();
  });
  await expect(page.locator("#password-error")).toHaveText("Паролата трябва да е поне 12 знака.");
});

test("a valid registration creates the account and signs in", async ({ page }) => {
  await page.goto("/register");
  await page.locator("#full_name").fill("Мария Иванова");
  await page.locator("#phone").fill("+359 888 123 456");
  await page.locator("#email").fill(`maria.${Date.now()}@example.com`);
  await page.locator("#password").fill("студена бира в петък");
  await page.locator("#password_confirm").fill("студена бира в петък");
  await page.locator("input[name=adult]").check();
  await page.getByRole("button", { name: "Създай профил" }).click();
  await page.waitForURL(/\/account/);
  await expect(page.getByRole("heading", { name: /Здрасти, Мария/ })).toBeVisible();
});

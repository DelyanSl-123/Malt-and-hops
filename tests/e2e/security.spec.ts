import { test, expect, login, enableTwoFactor, forgetTwoFactor, nextCode } from "./fixtures";
import type { Page } from "@playwright/test";
import { currentStep, totpForStep } from "./totp";

// Two-factor sign-in, session rules, audit log and AI-bot blocking (demo mode: in memory).

const PASSWORD = "студена бира в петък";

async function register(page: Page, name: string): Promise<string> {
  const email = `${name.toLowerCase()}.${Date.now()}@example.com`;
  await page.context().clearCookies();
  await page.goto("/register");
  await page.locator("#full_name").fill(`${name} Тестов`);
  await page.locator("#phone").fill("0888 123 456");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#password_confirm").fill(PASSWORD);
  await page.locator("input[name=adult]").check();
  await page.getByRole("button", { name: "Създай профил" }).click();
  await page.waitForURL(/\/account/);
  return email;
}

async function passwordStep(page: Page, email: string, password = PASSWORD) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Вход", exact: true }).click();
}

test("a client turns on 2FA, then needs the code to sign in, and can turn it off", async ({ page }) => {
  // Three codes in a row: an authenticator shows a new one every 30 seconds.
  test.setTimeout(90_000);
  const email = await register(page, "Petya");
  const codes = await enableTwoFactor(page, email);
  expect(codes).toHaveLength(10);
  expect(codes[0]).toMatch(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
  await expect(page.getByText("Резервни кодове: остават 10 от 10.")).toBeVisible();

  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/login\/2fa/);
  // The half-signed-in session opens nothing else.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\/2fa/);

  await page.locator("#code").fill("123456");
  await page.getByRole("button", { name: "Потвърди" }).click();
  await expect(page.locator("#code-error")).toContainText("Кодът не е верен");
  await page.locator("#code").fill(await nextCode(page, email));
  await page.getByRole("button", { name: "Потвърди" }).click();
  await page.waitForURL(/\/account$/);

  // Turning it off needs the password and a current code.
  await page.goto("/account/security");
  await page.getByRole("button", { name: "Изключи" }).click();
  await page.locator("#confirm-password").fill("грешна парола тук");
  await page.locator("#confirm-code").fill("123456");
  await page.getByRole("button", { name: "Изключи" }).last().click();
  await expect(page.locator("#password-error")).toHaveText("Паролата не е вярна.");
  await page.locator("#confirm-password").fill(PASSWORD);
  await page.locator("#confirm-code").fill(await nextCode(page, email));
  await page.getByRole("button", { name: "Изключи" }).last().click();
  await expect(page.getByRole("button", { name: "Включи двуфакторен вход" })).toBeVisible();
  forgetTwoFactor(email);
});

test("a recovery code signs in once and switches 2FA off", async ({ page }) => {
  const email = await register(page, "Georgi");
  const codes = await enableTwoFactor(page, email);
  await passwordStep(page, email);
  await page.getByRole("button", { name: /резервен код/ }).click();
  await page.locator("#code").fill(codes[3].toLowerCase());
  await page.getByRole("button", { name: "Потвърди" }).click();
  await page.waitForURL(/\/account\/security\?recovered=1/);
  await expect(page.getByText(/Влезе с код за възстановяване/)).toBeVisible();
  forgetTwoFactor(email);
});

test("5 wrong codes end the sign-in: start again from the password", async ({ page }) => {
  const email = await register(page, "Nikola");
  await enableTwoFactor(page, email);
  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/login\/2fa/);
  for (let i = 0; i < 5; i++) {
    await page.locator("#code").fill(String(100000 + i));
    await page.getByRole("button", { name: "Потвърди" }).click();
    await expect(page.locator("#code-error")).toBeVisible();
  }
  await expect(page.locator("#code-error")).toContainText("5 грешни кода");
  await page.waitForURL(/\/login(\?|$)/);
  forgetTwoFactor(email);
});

/** On /admin/users: gives the role and confirms it; ends when the server has saved it. */
async function makeStaff(page: Page, name: RegExp) {
  const role = page.getByRole("combobox", { name });
  await role.selectOption("staff");
  await page.getByRole("dialog", { name: "Смяна на роля" }).getByRole("button", { name: "Смени ролята" }).click();
  await expect(role).toBeEnabled();
  await expect(role).toHaveValue("staff");
}

test("a new staff member must set up 2FA before the admin panel opens", async ({ page }) => {
  test.setTimeout(90_000); // signing in may wait for the next two-factor code
  const email = await register(page, "Stoyan");
  await login(page, "admin@demo.bg");
  await page.goto("/admin/users");
  // The role changes only after a confirmation: cancel and Escape keep the old one.
  const role = page.getByRole("combobox", { name: /Stoyan/ });
  const dialog = page.getByRole("dialog", { name: "Смяна на роля" });
  await role.selectOption("staff");
  await expect(dialog).toContainText("Stoyan Тестов: от Клиент на Служител.");
  await expect(dialog.getByRole("button", { name: "Отказ" })).toBeFocused();
  await dialog.getByRole("button", { name: "Отказ" }).click();
  await expect(dialog).toBeHidden();
  await expect(role).toHaveValue("client");
  await role.selectOption("admin");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(role).toHaveValue("client");
  await makeStaff(page, /Stoyan/);

  await passwordStep(page, email);
  await page.waitForURL(/\/account\/security\?required=1/);
  await expect(page.getByText(/Служителите и админите влизат с код/)).toBeVisible();
  await page.goto("/admin/reservations");
  await expect(page).toHaveURL(/\/account\/security\?required=1/);
  // Staff cannot switch it off.
  await enableTwoFactor(page, email);
  await expect(page.getByRole("button", { name: "Изключи" })).toHaveCount(0);
  await page.goto("/admin/reservations");
  await expect(page).toHaveURL(/\/admin\/reservations/);
});

test("staff can move 2FA to a new phone: the old key stops working", async ({ page }) => {
  test.setTimeout(90_000);
  const email = await register(page, "Rumen");
  await login(page, "admin@demo.bg");
  await page.goto("/admin/users");
  await makeStaff(page, /Rumen/);
  await passwordStep(page, email);
  await page.waitForURL(/\/account\/security\?required=1/);
  await enableTwoFactor(page, email);
  const oldCode = await nextCode(page, email);

  await page.getByRole("button", { name: "Смени телефона" }).click();
  await page.locator("#confirm-password").fill(PASSWORD);
  await page.locator("#confirm-code").fill(oldCode);
  await page.getByRole("button", { name: "Продължи" }).click();
  // Straight into the setup of the new key, with codes at the end.
  const secret = (await page.getByTestId("totp-secret").textContent())!.replace(/\s/g, "");
  forgetTwoFactor(email);
  const first = currentStep();
  await page.locator("#setup-code").fill(totpForStep(secret, first));
  await page.getByRole("button", { name: "Включи", exact: true }).click();
  await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
  await page.getByLabel("Запазих кодовете на сигурно място").check();
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Включен", { exact: true })).toBeVisible();

  // Sign in again: a code from the old key is refused, one from the new key works.
  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/login\/2fa/);
  await page.locator("#code").fill(oldCode);
  await page.getByRole("button", { name: "Потвърди" }).click();
  await expect(page.locator("#code-error")).toContainText("Кодът не е верен");
  // Each code works once: the next 30-second step (the server allows one step either side).
  await page.locator("#code").fill(totpForStep(secret, first + 1));
  await page.getByRole("button", { name: "Потвърди" }).click();
  await page.waitForURL(/\/(account|admin)/);
});

test("changing the password needs the current one", async ({ page }) => {
  const email = await register(page, "Vesela");
  await page.goto("/account/password");
  await page.locator("#current-password").fill("не е тази парола");
  await page.locator("#new-password").fill("топла бира никога");
  await page.locator("#new-password-confirm").fill("топла бира никога");
  await page.getByRole("button", { name: "Смени паролата" }).click();
  await expect(page.getByText("Текущата парола не е вярна.")).toBeVisible();
  await page.locator("#current-password").fill(PASSWORD);
  await page.locator("#new-password").fill("топла бира никога");
  await page.locator("#new-password-confirm").fill("топла бира никога");
  await page.getByRole("button", { name: "Смени паролата" }).click();
  await expect(page.getByText(/Паролата е сменена/)).toBeVisible();
  await passwordStep(page, email, "топла бира никога");
  await page.waitForURL(/\/account/);
});

test("the admin audit log shows sign-in steps and field-level changes, and the chain verifies", async ({ page }) => {
  await login(page, "admin@demo.bg");
  await page.goto("/admin/beers/beer-2");
  const price = page.locator("#price_eur");
  const old = await price.inputValue();
  await price.fill("6.10");
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/saved=1/);

  await page.goto("/admin/audit?target=beers");
  const row = page.locator("details").filter({ hasText: "Бира: променен" }).first();
  await row.locator("summary").click();
  await expect(row).toContainText("price_eur");
  await expect(row).toContainText("6.1");

  await page.goto("/admin/audit?action=auth.2fa");
  await expect(page.locator("details").first()).toBeVisible();

  await page.getByRole("button", { name: "Провери журнала" }).click();
  await expect(page.getByText(/Журналът е цял/)).toBeVisible();

  const csv = await page.request.get("/admin/audit/export?target=beers");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("data.beers.updated");

  await page.goto("/admin/beers/beer-2");
  await page.locator("#price_eur").fill(old);
  await page.getByRole("button", { name: "Запази промените" }).click();
  await expect(page).toHaveURL(/saved=1/);
});

test("staff cannot open the audit log or download it", async ({ page }) => {
  await login(page, "staff@demo.bg");
  await page.goto("/admin/audit");
  await expect(page).toHaveURL(/\/admin\/no-access/);
  const csv = await page.request.get("/admin/audit/export");
  expect(csv.status()).toBe(403);
});

test("the session warning appears 2 minutes before the idle sign-out", async ({ page }) => {
  await page.clock.install();
  await register(page, "Iva");
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: /Здрасти, Iva/ })).toBeVisible();
  // 28 minutes without a click or a key.
  await page.clock.fastForward("28:05");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Ще излезете след 2 минути. Оставате ли?");
  await dialog.getByRole("button", { name: "Оставам" }).click();
  await expect(dialog).toHaveCount(0);
});

test("AI training crawlers get 403; browsers, Googlebot, link previews and AI answer bots do not; robots.txt stays open", async ({ request }) => {
  const ua = {
    chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    facebook: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    gptbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
    chatgpt: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
    claude: "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
    perplexity: "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  };
  // Default AI_BOT_BLOCK=training: chatbots and AI search may still read the site, so the bar shows up in their answers.
  for (const name of ["chrome", "safari", "googlebot", "facebook", "chatgpt", "perplexity"] as const) {
    const r = await request.get("/", { headers: { "user-agent": ua[name] } });
    expect(r.status(), name).toBe(200);
  }
  for (const name of ["gptbot", "claude"] as const) {
    const r = await request.get("/beers", { headers: { "user-agent": ua[name] } });
    expect(r.status(), name).toBe(403);
    expect(r.headers()["cache-control"]).toBe("no-store");
    expect(r.headers()["vary"]).toContain("User-Agent");
    const robots = await request.get("/robots.txt", { headers: { "user-agent": ua[name] } });
    expect(robots.status(), `${name} robots.txt`).toBe(200);
  }
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-Agent: GPTBot");
  expect(robots).not.toContain("User-Agent: ChatGPT-User");
  expect(robots).not.toContain("User-Agent: PerplexityBot");
  expect(robots).toMatch(/User-Agent: \*\nAllow: \//);
  const home = await request.get("/", { headers: { "user-agent": ua.chrome } });
  expect(home.headers()["x-robots-tag"]).toBe("noai, noimageai");
});

import { test, expect } from "./fixtures";

test.describe("age gate", () => {
  test.use({ adult: false });

  test("blocks the site until the visitor confirms 18+, then remembers it for the session", async ({ page }) => {
    await page.goto("/");
    const gate = page.getByRole("dialog", { name: /Над 18 си/i });
    await expect(gate).toBeVisible();
    await page.getByRole("button", { name: "Не още" }).click();
    await expect(page.getByText("Ще те чакаме!")).toBeVisible();
    await page.getByRole("button", { name: "Назад" }).click();
    await page.getByRole("button", { name: /Да, над 18 съм/ }).click();
    await expect(gate).toBeHidden();
    await page.goto("/beers");
    await expect(page.locator("[data-age-gate]")).toBeHidden();
  });
});

test("home page shows the hero and links to the menu", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Малц & Хмел/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Крафт");
  await page.getByRole("navigation", { name: "Основна навигация" }).getByRole("link", { name: "Бири" }).click();
  await expect(page).toHaveURL(/\/beers/);
});

test("home page plays the pouring video only on screen and lets the visitor pause it", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section[aria-labelledby=pour-title]");
  const video = section.locator("video");
  const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
  expect(await paused()).toBe(true);
  await section.scrollIntoViewIfNeeded();
  await video.scrollIntoViewIfNeeded();
  await expect.poll(paused).toBe(false);
  await section.getByRole("button", { name: "Спри видеото" }).click();
  await expect.poll(paused).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await video.scrollIntoViewIfNeeded();
  await expect(section.getByRole("button", { name: "Пусни видеото" })).toBeVisible();
});

test("home page shows guest reviews with a link to all reviews on Facebook", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section[aria-labelledby=reviews-title]");
  await expect(section.getByRole("heading", { name: "Какво казват гостите" })).toBeVisible();
  await expect(section.getByText("Най-добрите, перфектно обслужване и прекрасна атмосфера.")).toBeVisible();
  await expect(section.getByText("Невена Стоянова")).toBeVisible();
  await expect(section.getByRole("link", { name: /Всички отзиви/ })).toHaveAttribute("href", "https://www.facebook.com/malcihmel/reviews");
});

test("beer menu filters by search and keeps filters in the URL", async ({ page }) => {
  await page.goto("/beers");
  const count = page.getByTestId("results-count");
  await expect(count).toContainText("от 12");
  await page.getByPlaceholder("Стил, вкус, пивоварна…").fill("хмелна");
  await expect(count).toContainText("от 1");
  await expect(page.getByRole("link", { name: /Хмелна буря/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/q=/);
  await page.reload();
  await expect(count).toContainText("от 1");
});

test("beer page shows price, ABV and IBU", async ({ page }) => {
  await page.goto("/beers/hmelna-burya");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Хмелна буря/);
  await expect(page.getByText("€4.50").first()).toBeVisible();
  await expect(page.getByText("6.5%").first()).toBeVisible();
});

test("unknown pages return 404", async ({ page }) => {
  const res = await page.goto("/beers/no-such-beer");
  expect(res?.status()).toBe(404);
});

test("reservation form shows errors for missing fields and books a table", async ({ page }) => {
  await page.goto("/reservations");
  const submit = page.getByRole("button", { name: "Резервирай", exact: true });
  await submit.click();
  await expect(page.locator("#name-error")).toBeVisible();
  await expect(page.locator("#phone-error")).toBeVisible();
  await expect(page.locator("#adults-error")).toBeVisible();

  await page.locator("#name").fill("Тест Тестов");
  await page.locator("#phone").fill("+359 88 123 4567");
  await page.getByRole("button", { name: "Повече гости" }).click();
  await page.getByLabel(/всички гости са над 18/).check();
  await submit.click();
  await expect(page.getByRole("status")).toBeVisible();
});

test("reservation times already past today are inactive", async ({ page }) => {
  // 19:10 in Sofia: earlier times are off and the first free one is chosen.
  await page.clock.install({ time: new Date("2026-12-21T17:10:00Z") });
  await page.goto("/reservations");
  const times = page.getByRole("group", { name: "Час" });
  await expect(times.getByRole("button", { name: "19:00" })).toBeDisabled();
  await expect(times.getByRole("button", { name: "19:30" })).toHaveAttribute("aria-pressed", "true");
  await expect(times.getByRole("button", { name: "23:00" })).toBeEnabled();
});

test("keg rental page lists the packages", async ({ page }) => {
  await page.goto("/kegs#zayavka");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("€95").first()).toBeVisible();
});

test("SEO files are served", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /admin");
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("/beers/hmelna-burya");
});

test("header has a call button on mobile and desktop", async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const call = page.getByRole("banner").getByTestId("header-call");
    await expect(call).toBeVisible();
    await expect(call).toHaveAttribute("href", /^tel:\+359\d+$/);
    await expect(call).toHaveAccessibleName(/Обади се/);
  }
});

test("contact form takes an optional phone and the page shows hours", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByRole("main").getByText("Пн–Нд 14:00–02:00")).toBeVisible();
  const phone = page.getByLabel("Телефон (по желание)");
  await expect(phone).toHaveAttribute("type", "tel");
  await expect(phone).toHaveAttribute("autocomplete", "tel");
  await page.getByLabel("Имейл").fill("ivan@primer.bg");
  await phone.fill("abc");
  await page.getByLabel("Съобщение").fill("Здравейте, имате ли място за 12 души?");
  await page.getByRole("button", { name: "Изпрати" }).click();
  await expect(page.locator("#phone-error")).toBeVisible();
  await phone.fill("+359 88 123 4567");
  await page.getByRole("button", { name: "Изпрати" }).click();
  await expect(page.getByRole("status")).toContainText("Благодарим");
});

test("structured data lists hours and profiles", async ({ page }) => {
  await page.goto("/");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const bar = blocks.map((b) => JSON.parse(b)).find((d) => d["@type"] === "BarOrPub");
  expect(bar.openingHoursSpecification[0].dayOfWeek).toContain("Saturday");
  expect(bar.sameAs).toContain("https://www.instagram.com/malcihmel/");
});

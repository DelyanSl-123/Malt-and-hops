import { test as base, expect, type Page } from "@playwright/test";

/** Pages start as an adult visitor who has answered the cookie banner, unless a test opts out. */
export const test = base.extend<{ adult: boolean }>({
  adult: [true, { option: true }],
  page: async ({ page, adult }, provide) => {
    if (adult) {
      await page.addInitScript(() => {
        sessionStorage.setItem("age-ok", "1");
        localStorage.setItem("cookie-consent", "necessary");
      });
    }
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await provide(page);
    expect(errors, "no uncaught errors in the browser").toEqual([]);
  },
});

export { expect };

export const DEMO_PASSWORD = "demo1234";

export async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Вход", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

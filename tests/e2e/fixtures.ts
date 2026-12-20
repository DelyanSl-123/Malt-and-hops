import { test as base, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { currentStep, totpForStep } from "./totp";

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

/**
 * Authenticator secrets set up during this run. The demo server keeps them in memory for as
 * long as it runs, so they are kept in a file too: a retried test starts a new worker.
 */
const STORE = join(tmpdir(), `malt-e2e-totp-${process.env.E2E_PORT ?? 3200}.json`);
type Store = Record<string, { secret: string; last: number }>;
const read = (): Store => (existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : {});
const write = (s: Store) => writeFileSync(STORE, JSON.stringify(s));
const secrets = {
  get: (email: string) => read()[email]?.secret,
  set: (email: string, secret: string) => write({ ...read(), [email]: { secret, last: 0 } }),
  delete: (email: string) => {
    const s = read();
    delete s[email];
    write(s);
  },
};
const lastStep = {
  get: (email: string) => read()[email]?.last,
  set: (email: string, last: number) => {
    const s = read();
    if (s[email]) write({ ...s, [email]: { ...s[email], last } });
  },
  delete: (email: string) => lastStep.set(email, 0),
};

/** A new server (fresh demo data) knows no authenticators: call from globalSetup or before a run. */
export function resetTwoFactorStore() {
  if (existsSync(STORE)) rmSync(STORE);
}

/**
 * A fresh code for this account, like the phone app shows. A code is accepted once, so a
 * second sign-in in the same 30 seconds uses the next step (the server allows ±1 step) or waits.
 */
export async function nextCode(page: Page, email: string): Promise<string> {
  const secret = secrets.get(email);
  if (!secret) throw new Error(`no authenticator set up for ${email}`);
  let step = Math.max(currentStep(), (lastStep.get(email) ?? 0) + 1);
  while (step > currentStep() + 1) await page.waitForTimeout(1000);
  step = Math.max(step, currentStep());
  lastStep.set(email, step);
  return totpForStep(secret, step);
}

/** Two-factor setup from "My account → Security"; returns the recovery codes. */
export async function enableTwoFactor(page: Page, email: string): Promise<string[]> {
  await page.goto("/account/security");
  await page.getByRole("button", { name: "Включи двуфакторен вход" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.replace(/\s/g, "");
  secrets.set(email, secret);
  lastStep.delete(email);
  await page.locator("#setup-code").fill(await nextCode(page, email));
  await page.getByRole("button", { name: "Включи", exact: true }).click();
  // The codes appear once the server confirms the first code: wait for all ten.
  await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
  const codes = await page.getByTestId("recovery-codes").locator("li").allTextContents();
  await page.getByLabel("Запазих кодовете на сигурно място").check();
  await page.getByRole("button", { name: "Готово" }).click();
  await expect(page.getByText("Включен", { exact: true })).toBeVisible();
  return codes;
}

export function forgetTwoFactor(email: string) {
  secrets.delete(email);
  lastStep.delete(email);
}

/**
 * Signs in with the demo password. Staff and admins must use two-factor sign-in: on their first
 * sign-in the helper sets it up, later it enters the code, and it ends where the user lands.
 */
let loginCount = 0;

export async function login(page: Page, email: string) {
  await page.context().clearCookies();
  // Every test signs in from 127.0.0.1, so a full run would hit the per-IP sign-in limit
  // (20 per 15 minutes). Give each sign-in its own documentation-range address instead.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${(++loginCount % 250) + 1}` });
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Вход", exact: true }).click();
  await page.waitForURL((u) => u.pathname !== "/login");
  if (new URL(page.url()).pathname === "/login/2fa") {
    await page.locator("#code").fill(await nextCode(page, email));
    await page.getByRole("button", { name: "Потвърди" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  } else if (page.url().includes("/account/security?required=1")) {
    await enableTwoFactor(page, email);
    await page.goto("/admin");
  }
}

import { z } from "zod";

// Validation of the account forms. Shared by the server actions (src/lib/actions/auth.ts),
// their browser version for the static demo (src/lib/static/auth-actions.ts) and the live
// checks in the forms (src/components/forms/auth-forms.tsx), so all three give the same answer.
// Password rules live in ./password-policy.ts.

import { PASSWORD_MESSAGES, checkPasswordPolicy } from "./password-policy";

export const NAME_MAX = 80;

export const emailSchema = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .superRefine(
    oneOf(
      [(v) => v.length > 0, "Въведи имейл."],
      [(v) => v.length <= 254, "Имейлът е твърде дълъг."],
      [(v) => z.email().safeParse(v).success, "Въведи валиден имейл, напр. ime@abv.bg."],
    ),
  );

/** First problem of a new password, as a message, or null. Not trimmed: spaces are part of a passphrase. */
export function passwordProblem(p: string, context: { email?: string; name?: string } = {}): string | null {
  const [first] = checkPasswordPolicy(p, context);
  return first ? PASSWORD_MESSAGES[first] : null;
}

/** One message per field, most basic problem first. (Plain checks, no "abort": an aborted
 * field would stop the form-level password checks below from running.) */
function oneOf(...rules: [(v: string) => boolean, string][]) {
  return (v: string, ctx: z.RefinementCtx) => {
    const failed = rules.find(([test]) => !test(v));
    if (failed) ctx.addIssue({ code: "custom", message: failed[1] });
  };
}

const fullName = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .superRefine(
    oneOf(
      [(v) => v.length > 0, "Въведи име и фамилия."],
      [(v) => v.length <= NAME_MAX, `Името трябва да е до ${NAME_MAX} символа.`],
      [(v) => /^[\p{L}][\p{L}'’. -]*$/u.test(v), "Името може да съдържа само букви, интервал, тире и апостроф."],
      [(v) => v.split(" ").filter((w) => w.replace(/[^\p{L}]/gu, "").length >= 2).length >= 2, "Въведи име и фамилия."],
    ),
  );

const phone = z
  .string()
  .transform((v) => v.trim())
  .superRefine(
    oneOf(
      [(v) => v.length > 0, "Въведи телефон."],
      [
        (v) => /^[0-9+\s\-()]+$/.test(v) && /^\+?\d{9,15}$/.test(v.replace(/[\s\-()]/g, "")),
        "Въведи валиден телефон, напр. 0888 123 456 или +359 888 123 456.",
      ],
    ),
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Въведи парола."),
  next: z.string().optional(),
});

/** New password typed twice (registration, password change). */
function confirmMatches(v: { password: string; password_confirm: string }, ctx: z.RefinementCtx) {
  if (!v.password_confirm) {
    ctx.addIssue({ code: "custom", path: ["password_confirm"], message: "Повтори паролата." });
  } else if (v.password !== v.password_confirm) {
    ctx.addIssue({ code: "custom", path: ["password_confirm"], message: "Паролите не съвпадат." });
  }
}

export const registerSchema = z
  .object({
    full_name: fullName,
    phone,
    email: emailSchema,
    password: z.string().max(1000),
    password_confirm: z.string().default(""),
    adult: z.preprocess((v) => v === "on", z.literal(true, { error: "Регистрацията е само за пълнолетни." })),
  })
  // Runs even when other fields are wrong, so the password errors show right away.
  .superRefine(
    (v, ctx) => {
      const password = String(v.password ?? "");
      const problem = passwordProblem(password, { email: String(v.email ?? ""), name: String(v.full_name ?? "") });
      if (problem) ctx.addIssue({ code: "custom", path: ["password"], message: problem });
      confirmMatches({ password, password_confirm: String(v.password_confirm ?? "") }, ctx);
    },
    { when: () => true },
  );

export const REGISTER_FIELDS = ["full_name", "phone", "email", "password", "password_confirm", "adult"] as const;

/** New password typed twice (password change / reset). */
export function newPasswordSchema(context: { email?: string; name?: string } = {}) {
  return z
    .object({ password: z.string().max(1000), password_confirm: z.string().default("") })
    .superRefine(
      (v, ctx) => {
        const password = String(v.password ?? "");
        const problem = passwordProblem(password, context);
        if (problem) ctx.addIssue({ code: "custom", path: ["password"], message: problem });
        confirmMatches({ password, password_confirm: String(v.password_confirm ?? "") }, ctx);
      },
      { when: () => true },
    );
}

export const profileSchema = z.object({
  full_name: fullName,
  phone,
});

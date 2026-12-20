import { z } from "zod";

// Validation of the account forms. Shared by the server actions (src/lib/actions/auth.ts)
// and their browser version for the static demo (src/lib/static/auth-actions.ts).

export const emailSchema = z.string().trim().toLowerCase().max(120).pipe(z.email("Въведи валиден имейл."));
export const passwordSchema = z
  .string()
  .min(8, "Паролата трябва да е поне 8 знака.")
  .max(72, "Паролата е твърде дълга.");
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s\-()]{7,20}$/, "Въведи валиден телефон.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Въведи парола."),
  next: z.string().optional(),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Въведи име.").max(80),
  phone,
  email: emailSchema,
  password: passwordSchema,
  adult: z.preprocess((v) => v === "on", z.literal(true, { error: "Регистрацията е само за пълнолетни." })),
});

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Въведи име.").max(80),
  phone,
});

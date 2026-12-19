"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DEMO_COOKIE, getCurrentUser, safeNext } from "../auth";
import { demoId, demoStore } from "../demo-store";
import type { FormState } from "../form-state";
import { rateLimit } from "../rate-limit";
import { serverClient } from "../supabase/server";
import { siteUrl } from "../site";
import { fieldErrors, formDataToObject } from "../validation";

const email = z.string().trim().toLowerCase().max(120).pipe(z.email("Въведи валиден имейл."));
const password = z.string().min(8, "Паролата трябва да е поне 8 знака.").max(72, "Паролата е твърде дълга.");
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s\-()]{7,20}$/, "Въведи валиден телефон.");

const loginSchema = z.object({ email, password: z.string().min(1, "Въведи парола."), next: z.string().optional() });

const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Въведи име.").max(80),
  phone,
  email,
  password,
  adult: z.preprocess((v) => v === "on", z.literal(true, { error: "Регистрацията е само за пълнолетни." })),
});

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Въведи име.").max(80),
  phone,
});

function demoSession(id: string) {
  return cookies().then((c) =>
    c.set(DEMO_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8 }),
  );
}

function homeFor(role: string) {
  return role === "client" ? "/account" : "/admin";
}

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formDataToObject(fd, ["email", "password", "next"]);
  const parsed = loginSchema.safeParse(values);
  const keep = { email: values.email ?? "", next: values.next ?? "" };
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values: keep };
  if (!rateLimit(`login:${parsed.data.email}`, 8, 15 * 60 * 1000)) {
    return { status: "error", message: "Твърде много опити. Изчакай 15 минути.", values: keep };
  }

  let role = "client";
  const db = await serverClient();
  if (db) {
    const { data, error } = await db.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
    if (error || !data.user) {
      const unconfirmed = error?.code === "email_not_confirmed";
      return {
        status: "error",
        message: unconfirmed ? "Потвърди имейла си от линка, който ти изпратихме." : "Грешен имейл или парола.",
        values: keep,
      };
    }
    const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    role = profile?.role ?? "client";
  } else {
    const u = demoStore().users.find((x) => x.email === parsed.data.email && x.password === parsed.data.password);
    if (!u) return { status: "error", message: "Грешен имейл или парола.", values: keep };
    await demoSession(u.id);
    role = u.role;
  }
  redirect(safeNext(parsed.data.next, homeFor(role)));
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = formDataToObject(fd, ["full_name", "phone", "email", "password", "adult"]);
  const parsed = registerSchema.safeParse(values);
  const { password: _pw, ...keep } = values;
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values: keep };
  if (!rateLimit(`signup:${parsed.data.email}`, 3, 60 * 60 * 1000)) {
    return { status: "error", message: "Твърде много опити. Опитай по-късно.", values: keep };
  }

  const db = await serverClient();
  if (db) {
    const { data, error } = await db.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.full_name, phone: parsed.data.phone },
        emailRedirectTo: `${siteUrl}/auth/callback?next=/account`,
      },
    });
    if (error) {
      const taken = error.code === "user_already_exists";
      return {
        status: "error",
        message: taken ? "Вече има профил с този имейл. Влез или смени паролата." : "Регистрацията не успя. Опитай пак.",
        values: keep,
      };
    }
    if (!data.session) {
      return { status: "success", message: "Изпратихме ти имейл. Натисни линка в него, за да активираш профила си." };
    }
    redirect("/account");
  }

  const store = demoStore();
  if (store.users.some((u) => u.email === parsed.data.email)) {
    return { status: "error", message: "Вече има профил с този имейл. Влез или смени паролата.", values: keep };
  }
  const id = demoId("u");
  store.users.push({
    id,
    email: parsed.data.email,
    password: parsed.data.password,
    full_name: parsed.data.full_name,
    phone: parsed.data.phone,
    role: "client",
    created_at: new Date().toISOString(),
  });
  await demoSession(id);
  redirect("/account");
}

export async function signOut(): Promise<void> {
  const db = await serverClient();
  if (db) await db.auth.signOut();
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/");
}

export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const values = formDataToObject(fd, ["full_name", "phone"]);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error), values };

  const db = await serverClient();
  if (db) {
    const { error } = await db.from("profiles").update(parsed.data).eq("id", user.id);
    if (error) return { status: "error", message: "Не успяхме да запазим промените.", values };
  } else {
    const u = demoStore().users.find((x) => x.id === user.id);
    if (u) Object.assign(u, parsed.data);
  }
  return { status: "success", message: "Запазено." };
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return { status: "error", errors: { email: "Въведи валиден имейл." } };
  const db = await serverClient();
  if (db && rateLimit(`reset:${parsed.data}`, 3, 60 * 60 * 1000)) {
    await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/auth/callback?next=/account/password` });
  }
  // Same answer whether or not the e-mail exists, so accounts cannot be enumerated.
  return { status: "success", message: "Ако има профил с този имейл, ще получиш линк за нова парола." };
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/password");
  const parsed = password.safeParse(fd.get("password"));
  if (!parsed.success) return { status: "error", errors: { password: parsed.error.issues[0].message } };
  const db = await serverClient();
  if (db) {
    const { error } = await db.auth.updateUser({ password: parsed.data });
    if (error) return { status: "error", message: "Паролата не беше сменена. Опитай с друга." };
  } else {
    const u = demoStore().users.find((x) => x.id === user.id);
    if (u) u.password = parsed.data;
  }
  return { status: "success", message: "Паролата е сменена." };
}

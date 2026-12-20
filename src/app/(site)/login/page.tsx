import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";
import { EXPIRED_MESSAGE } from "@/lib/security/session-rules";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

async function Login({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, "");
  const user = await getCurrentUser();
  if (user) redirect(next || (user.role === "client" ? "/account" : "/admin"));
  const demo = !isSupabaseConfigured;
  return (
    <>
      {(sp.reason === "idle" || sp.reason === "absolute") && (
        <p role="status" className="mb-5 rounded-2xl bg-accent/15 px-5 py-4 text-sm font-bold">
          {EXPIRED_MESSAGE[sp.reason]}
        </p>
      )}
      {sp.error === "link" && (
        <p role="alert" className="mb-5 rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
          Линкът е невалиден или изтекъл. Опитай отново.
        </p>
      )}
      <LoginForm next={next} demo={demo} />
      <p className="mt-6 text-center text-sm text-muted">
        Нямаш профил?{" "}
        <Link href="/register" className="font-bold text-accent-text hover:underline">
          Регистрирай се
        </Link>
      </p>
      {demo && (
        <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-line p-5 text-sm">
          <p className="font-bold">Демо режим (без база данни)</p>
          <p className="mt-1 text-muted">Парола за всички: demo1234</p>
          <ul className="mt-3 space-y-1 font-mono text-[13px]">
            <li>admin@demo.bg – Админ</li>
            <li>staff@demo.bg – Служител</li>
            <li>client@demo.bg – Клиент</li>
          </ul>
        </div>
      )}
    </>
  );
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthShell
      eyebrow="Профил"
      title="Вход"
      aside={<p className="font-display text-3xl font-black uppercase leading-tight">Добре дошъл обратно. Халбата те чака.</p>}
    >
      <Suspense>
        <Login searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

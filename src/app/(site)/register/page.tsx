import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";

export const metadata: Metadata = {
  title: "Регистрация",
  description: "Създай профил, за да виждаш резервациите и заявките си за кегове и да резервираш по-бързо.",
  robots: { index: false },
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Нов профил"
      title="Регистрация"
      aside={
        <ul className="space-y-2 text-lg">
          <li>✓ Всичките ти резервации на едно място</li>
          <li>✓ Заявки за кегове и техният статус</li>
          <li>✓ Формите се попълват сами</li>
        </ul>
      }
    >
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-muted">
        Вече имаш профил?{" "}
        <Link href="/login" className="font-bold text-accent-text hover:underline">
          Влез
        </Link>
      </p>
    </AuthShell>
  );
}

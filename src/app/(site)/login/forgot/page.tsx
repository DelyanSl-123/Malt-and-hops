import type { Metadata } from "next";
import { ForgotForm } from "@/components/forms/auth-forms";
import { AuthShell } from "@/components/site/auth-shell";

export const metadata: Metadata = { title: "Забравена парола", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell eyebrow="Профил" title="Нова парола">
      <p className="mb-6 text-muted">Въведи имейла си и ще ти изпратим линк за нова парола.</p>
      <ForgotForm />
    </AuthShell>
  );
}

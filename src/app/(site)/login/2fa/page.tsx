import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/site/auth-shell";
import { TwoFactorStep } from "@/components/security/two-factor-step";

export const metadata: Metadata = { title: "Код за вход", robots: { index: false } };

// Works the same in the server build and in the static Pages demo: the step runs in the
// browser and calls the security actions (server actions, or their browser versions).
export default function TwoFactorPage() {
  return (
    <AuthShell
      eyebrow="Двуфакторен вход"
      title="Код за вход"
      aside={<p className="font-display text-3xl font-black uppercase leading-tight">Още една стъпка и халбата е твоя.</p>}
    >
      <Suspense fallback={<p className="text-muted">Зареждаме…</p>}>
        <TwoFactorStep />
      </Suspense>
    </AuthShell>
  );
}

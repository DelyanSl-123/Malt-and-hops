// Static demo version of src/app/(site)/login/page.tsx (copied over it by
// scripts/prepare-static-export.mjs): no server, so the session is read in the browser.
import type { Metadata } from "next";
import { AuthShell } from "@/components/site/auth-shell";
import { StaticLogin } from "@/components/static/static-login";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Профил"
      title="Вход"
      aside={<p className="font-display text-3xl font-black uppercase leading-tight">Добре дошъл обратно. Халбата те чака.</p>}
    >
      <StaticLogin />
    </AuthShell>
  );
}

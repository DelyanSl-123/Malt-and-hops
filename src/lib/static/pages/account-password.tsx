// Static demo version of src/app/(site)/account/password/page.tsx (copied over it by
// scripts/prepare-static-export.mjs). The reset link from the e-mail signs the visitor in here.
import type { Metadata } from "next";
import Link from "next/link";
import { PasswordForm } from "@/components/forms/auth-forms";
import { StaticPasswordGuard } from "@/components/static/static-account";

export const metadata: Metadata = { title: "Смяна на парола", robots: { index: false } };

export default function PasswordPage() {
  return (
    <div className="container-site max-w-md pb-24 pt-12 md:pt-16">
      <Link href="/account" className="text-sm font-bold text-muted hover:text-fg">
        ← Профил
      </Link>
      <h1 className="display-l mt-4">Нова парола</h1>
      <div className="mt-8">
        <StaticPasswordGuard>
          <PasswordForm />
        </StaticPasswordGuard>
      </div>
    </div>
  );
}

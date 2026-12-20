import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "@/components/forms/auth-forms";
import { needsCurrentPassword } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Смяна на парола", robots: { index: false } };

async function Guard() {
  const user = await requireUser("/account/password");
  return <PasswordForm email={user.email} name={user.full_name} askCurrent={await needsCurrentPassword()} />;
}

export default function PasswordPage() {
  return (
    <div className="container-site max-w-md pb-24 pt-12 md:pt-16">
      <Link href="/account" className="text-sm font-bold text-muted hover:text-fg">
        ← Профил
      </Link>
      <h1 className="display-l mt-4">Нова парола</h1>
      <div className="mt-8">
        <Suspense>
          <Guard />
        </Suspense>
      </div>
    </div>
  );
}

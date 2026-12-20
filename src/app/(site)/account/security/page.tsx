import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SecurityPanel } from "@/components/security/security-panel";

export const metadata: Metadata = { title: "Сигурност на профила", robots: { index: false } };

// Same page in the server build and in the static Pages demo: the panel reads the session
// and calls the security actions from the browser.
export default function SecurityPage() {
  return (
    <div className="container-site max-w-2xl pb-24 pt-12 md:pt-16">
      <Link href="/account" className="text-sm font-bold text-muted hover:text-fg">
        ← Профил
      </Link>
      <h1 className="display-l mt-4">Сигурност</h1>
      <div className="mt-8">
        <Suspense fallback={<p className="text-muted">Зареждаме…</p>}>
          <SecurityPanel />
        </Suspense>
      </div>
    </div>
  );
}

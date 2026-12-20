import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/roles";
import { sofiaToday } from "@/lib/validation";
import { dashboardCounts } from "@/lib/admin/repo";
import { AdminShellView } from "@/components/admin/views/shell";

export const metadata: Metadata = {
  title: { default: "Админ панел", template: "%s · Админ | Малц & Хмел" },
  robots: { index: false, follow: false },
};

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (!isStaffRole(user.role)) redirect("/account");
  await connection();
  const counts = await dashboardCounts(sofiaToday());

  return (
    <AdminShellView user={user} counts={counts}>
      {children}
    </AdminShellView>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-bg text-muted">Зареждаме…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

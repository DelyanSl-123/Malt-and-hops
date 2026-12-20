// Static demo version of src/app/admin (this folder is copied over it by
// scripts/prepare-static-export.mjs). No server: the pages read the session and the data in
// the browser, with the public key; Row Level Security in the database protects the data.
import type { Metadata } from "next";
import { StaticAdminShell } from "@/components/static/admin/shell";

export const metadata: Metadata = {
  title: { default: "Админ панел", template: "%s · Админ | Малц & Хмел" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <StaticAdminShell>{children}</StaticAdminShell>;
}

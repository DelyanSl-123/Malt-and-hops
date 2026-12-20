// Static demo version of src/app/(site)/account/page.tsx (copied over it by
// scripts/prepare-static-export.mjs).
import type { Metadata } from "next";
import { StaticAccount } from "@/components/static/static-account";

export const metadata: Metadata = { title: "Моят профил", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="container-site pb-24 pt-12 md:pt-16">
      <StaticAccount />
    </div>
  );
}

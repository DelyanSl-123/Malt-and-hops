import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getMyKegRequests, getMyReservations } from "@/lib/account";
import { sofiaToday } from "@/lib/validation";
import { AccountView } from "@/components/site/account-view";

export const metadata: Metadata = { title: "Моят профил", robots: { index: false } };

async function Account() {
  const user = await requireUser("/account");
  const [reservations, kegs] = await Promise.all([getMyReservations(user.id), getMyKegRequests(user.id)]);
  return <AccountView user={user} reservations={reservations} kegs={kegs} today={sofiaToday()} />;
}

export default function AccountPage() {
  return (
    <div className="container-site pb-24 pt-12 md:pt-16">
      <Suspense fallback={<p className="text-muted">Зареждаме профила…</p>}>
        <Account />
      </Suspense>
    </div>
  );
}

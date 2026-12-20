"use client";

import { useEffect, useState } from "react";
import type { Reservation } from "@/lib/types";
import { browserClient } from "@/lib/static/browser-client";
import { sofiaToday } from "@/lib/validation";
import { PasswordForm } from "@/components/forms/auth-forms";
import { needsCurrentPassword } from "@/lib/actions/auth";
import { AccountView, type AccountKegRequest } from "@/components/site/account-view";
import { useRequiredBrowserUser } from "./use-browser-user";

/** Static demo version of the profile page: the data is read in the browser, RLS limits it to the user's own rows. */
type AccountData = { reservations: Reservation[]; kegs: AccountKegRequest[]; failed: boolean };

async function fetchAccount(userId: string): Promise<AccountData> {
  const db = browserClient();
  if (!db) return { reservations: [], kegs: [], failed: true };
  const [res, kegs] = await Promise.all([
    db.from("reservations").select("*").eq("user_id", userId).order("date", { ascending: false }).limit(50),
    db
      .from("keg_requests")
      .select("*, package:keg_packages(name, volume_l)")
      .eq("user_id", userId)
      .order("event_date", { ascending: false })
      .limit(50),
  ]);
  return {
    reservations: (res.data as Reservation[]) ?? [],
    kegs: (kegs.data as AccountKegRequest[]) ?? [],
    failed: Boolean(res.error || kegs.error),
  };
}

/** Static demo version of the profile page: the data is read in the browser, RLS limits it to the user's own rows. */
export function StaticAccount() {
  const user = useRequiredBrowserUser("/account/");
  const [data, setData] = useState<AccountData | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetchAccount(user.id)
      .then((d) => alive && setData(d))
      .catch(() => alive && setData({ reservations: [], kegs: [], failed: true }));
    return () => {
      alive = false;
    };
  }, [user, version]);

  if (!user || !data) return <p className="text-muted">Зареждаме профила…</p>;
  return (
    <>
      {data.failed && (
        <p role="alert" className="mb-6 rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
          Не успяхме да заредим всички заявки. Опресни страницата.
        </p>
      )}
      <AccountView
        user={user}
        reservations={data.reservations}
        kegs={data.kegs}
        today={sofiaToday()}
        onChanged={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

/** Static demo version of the password page: guests go to login, the form knows the user for its rules. */
export function StaticPasswordForm() {
  const user = useRequiredBrowserUser("/account/password/");
  const [askCurrent, setAskCurrent] = useState<boolean | null>(null);
  useEffect(() => {
    needsCurrentPassword().then(setAskCurrent);
  }, []);
  return user && askCurrent !== null ? (
    <PasswordForm email={user.email} name={user.full_name} askCurrent={askCurrent} />
  ) : (
    <p className="text-muted">Зареждаме…</p>
  );
}

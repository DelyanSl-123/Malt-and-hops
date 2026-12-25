"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { getCurrentUser } from "../auth";
import { demoId, demoStore } from "../demo-store";
import { serverClient } from "../supabase/server";
import { rateLimit } from "../rate-limit";
import { kegCancellable } from "../keg-status";
import type { FormState } from "../form-state";
import {
  contactRow,
  contactSchema,
  fieldErrors,
  formDataToObject,
  kegRequestSchema,
  reservationSchema,
  sofiaNowTime,
  sofiaToday,
} from "../validation";
import { isStaffRole } from "../roles";
import { countPending, fetchMine, fetchPending, statusMap, type HeaderMe } from "../header-news";
import { getSettings } from "../data";

async function clientKey(scope: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return `${scope}:${ip}`;
}

const TOO_MANY: FormState = {
  status: "error",
  message: "Твърде много опити. Опитай пак след малко или ни се обади.",
};

const SAVE_FAILED = "Нещо се обърка и заявката не е записана. Опитай пак или ни се обади.";


const ACCOUNT_TAG = "account";

const RESERVATION_KEYS = ["date", "time", "guests", "name", "phone", "email", "note", "event_id", "adults", "website"];

export async function submitReservation(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, RESERVATION_KEYS);
  const settings = await getSettings();
  const parsed = reservationSchema(sofiaToday(), { openingHours: settings.opening_hours, nowTime: sofiaNowTime() }).safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  if (!rateLimit(await clientKey("reservation"))) return { ...TOO_MANY, values };

  const { adults: _adults, website: _website, ...data } = parsed.data;
  const user = await getCurrentUser();
  const row = {
    ...data,
    email: data.email ?? null,
    note: data.note ?? null,
    event_id: data.event_id ?? null,
    user_id: user?.id ?? null,
    status: "new" as const,
  };

  const db = await serverClient();
  if (db) {
    const { error } = await db.from("reservations").insert(row);
    if (error) {
      console.error("[reservation]", error);
      return { status: "error", message: SAVE_FAILED, values };
    }
  } else {
    demoStore().reservations.unshift({ ...row, id: demoId("r"), created_at: new Date().toISOString() });
  }
  return {
    status: "success",
    message: `Готово, ${row.name.split(" ")[0]}! Ще потвърдим резервацията с обаждане или SMS до 15 минути.`,
  };
}

const KEG_KEYS = ["package_id", "quantity", "event_date", "beer_preference", "delivery", "address", "name", "phone", "email", "note", "adult", "website"];

export async function submitKegRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, KEG_KEYS);
  const parsed = kegRequestSchema().safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  if (!rateLimit(await clientKey("keg"))) return { ...TOO_MANY, values };

  const { adult: _adult, website: _website, ...data } = parsed.data;
  const user = await getCurrentUser();
  const row = {
    ...data,
    email: data.email ?? null,
    note: data.note ?? null,
    beer_preference: data.beer_preference ?? null,
    address: data.delivery ? (data.address ?? null) : null,
    user_id: user?.id ?? null,
    status: "new" as const,
  };

  const db = await serverClient();
  if (db) {
    const { error } = await db.from("keg_requests").insert(row);
    if (error) {
      console.error("[keg_request]", error);
      return { status: "error", message: SAVE_FAILED, values };
    }
  } else {
    if (!demoStore().kegPackages.some((k) => k.id === row.package_id)) {
      return { status: "error", message: "Провери полетата в червено.", errors: { package_id: "Избери кег." }, values };
    }
    demoStore().kegRequests.unshift({ ...row, id: demoId("k"), created_at: new Date().toISOString() });
  }
  return {
    status: "success",
    message: "Заявката е приета! Ще ти се обадим до края на деня, за да уточним бирата, доставката и депозита.",
  };
}

export async function submitContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, ["email", "phone", "message", "website"]);
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  if (!rateLimit(await clientKey("contact"))) return { ...TOO_MANY, values };

  const db = await serverClient();
  if (db) {
    const { error } = await db.from("contact_messages").insert(contactRow(parsed.data));
    if (error) {
      console.error("[contact]", error);
      return { status: "error", message: SAVE_FAILED, values };
    }
  } else {
    demoStore().messages.unshift({
      id: demoId("m"),
      email: parsed.data.email,
      phone: parsed.data.phone ?? null,
      message: parsed.data.message,
      handled: false,
      created_at: new Date().toISOString(),
    });
  }
  return { status: "success", message: "Благодарим! Отговаряме до 24 часа." };
}

/** Name, phone and e-mail of the signed-in visitor, to prefill the public forms. */
export async function getMyContact(): Promise<{ name: string; phone: string; email: string } | null> {
  const user = await getCurrentUser();
  return user ? { name: user.full_name, phone: user.phone, email: user.email } : null;
}

export async function cancelMyReservation(id: string): Promise<{ ok: boolean; message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Влез отново." };
  const db = await serverClient();
  if (db) {
    const { error } = await db.rpc("cancel_my_reservation", { target: id });
    if (error) return { ok: false, message: "Резервацията не може да бъде отказана." };
  } else {
    const r = demoStore().reservations.find((x) => x.id === id && x.user_id === user.id);
    if (!r || r.status === "cancelled") return { ok: false, message: "Резервацията не може да бъде отказана." };
    r.status = "cancelled";
  }
  updateTag(ACCOUNT_TAG);
  return { ok: true };
}

export async function cancelMyKegRequest(id: string): Promise<{ ok: boolean; message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Влез отново." };
  const db = await serverClient();
  if (db) {
    const { error } = await db.rpc("cancel_my_keg_request", { target: id });
    if (error) return { ok: false, message: "Заявката не може да бъде отказана." };
  } else {
    const k = demoStore().kegRequests.find((x) => x.id === id && x.user_id === user.id);
    if (!k || !kegCancellable(k, sofiaToday())) return { ok: false, message: "Заявката не може да бъде отказана." };
    k.status = "cancelled";
  }
  updateTag(ACCOUNT_TAG);
  return { ok: true };
}

/** Minimal session info for the header (the public pages themselves stay cached). */
export async function whoAmI(): Promise<HeaderMe | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const me: HeaderMe = { id: user.id, name: user.full_name, role: user.role, pending: 0, mine: {} };
  const db = await serverClient();
  if (isStaffRole(user.role)) {
    const today = sofiaToday();
    if (db) me.pending = await fetchPending(db, today);
    else {
      const store = demoStore();
      me.pending = countPending(store.reservations, store.kegRequests, store.messages, today);
    }
  } else if (db) {
    me.mine = await fetchMine(db, user.id);
  } else {
    const store = demoStore();
    me.mine = statusMap(
      store.reservations.filter((r) => r.user_id === user.id),
      store.kegRequests.filter((k) => k.user_id === user.id),
    );
  }
  return me;
}

// Browser-side stand-in for src/lib/actions/public.ts, used only in the static
// Imports use the @/ alias: this file is copied to another folder for the static build.
// GitHub Pages demo (scripts/prepare-static-export.mjs swaps it in), where there
// is no server to run server actions. Same function names and return shapes.
//
// With Supabase configured, the forms insert straight into Supabase with the public
// key: Row Level Security lets visitors create reservations, keg requests and contact
// messages (status "new"), linked to their own user id when they are signed in.
// Without Supabase, the forms validate and answer, but nothing is saved.
import type { FormState } from "@/lib/form-state";
import { browserClient, currentBrowserUser } from "@/lib/static/browser-client";
import {
  contactRow,
  contactSchema,
  fieldErrors,
  formDataToObject,
  kegRequestSchema,
  reservationSchema,
  sofiaToday,
} from "@/lib/validation";
import { isStaffRole } from "@/lib/roles";
import { fetchMine, fetchPending, type HeaderMe } from "@/lib/header-news";

const SAVE_FAILED = "Нещо се обърка и заявката не е записана. Опитай пак или ни се обади.";
const DEMO_NOTE = " (Демо версия: заявката не е записана.)";

/** Signed-in visitor's id, so the request shows up in their profile. */
async function myId(): Promise<string | null> {
  return (await currentBrowserUser())?.id ?? null;
}

async function insert(table: string, row: Record<string, unknown>): Promise<"saved" | "demo" | "failed"> {
  const db = browserClient();
  if (!db) return "demo";
  // No .select() after the insert: guests may create rows but not read them back.
  const { error } = await db.from(table).insert(row);
  if (error) {
    console.error(`[${table}]`, error);
    return "failed";
  }
  return "saved";
}

const RESERVATION_KEYS = ["date", "time", "guests", "name", "phone", "email", "note", "event_id", "adults", "website"];

export async function submitReservation(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, RESERVATION_KEYS);
  const parsed = reservationSchema().safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  const { adults: _adults, website: _website, ...data } = parsed.data;
  const result = await insert("reservations", {
    ...data,
    email: data.email ?? null,
    note: data.note ?? null,
    event_id: data.event_id ?? null,
    user_id: await myId(),
    status: "new",
  });
  if (result === "failed") return { status: "error", message: SAVE_FAILED, values };
  return {
    status: "success",
    message:
      `Готово, ${data.name.split(" ")[0]}! Ще потвърдим резервацията с обаждане или SMS до 15 минути.` +
      (result === "demo" ? DEMO_NOTE : ""),
  };
}

const KEG_KEYS = ["package_id", "quantity", "event_date", "beer_preference", "delivery", "address", "name", "phone", "email", "note", "adult", "website"];

export async function submitKegRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, KEG_KEYS);
  const parsed = kegRequestSchema().safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  const { adult: _adult, website: _website, ...data } = parsed.data;
  const result = await insert("keg_requests", {
    ...data,
    email: data.email ?? null,
    note: data.note ?? null,
    beer_preference: data.beer_preference ?? null,
    address: data.delivery ? (data.address ?? null) : null,
    user_id: await myId(),
    status: "new",
  });
  if (result === "failed") return { status: "error", message: SAVE_FAILED, values };
  return {
    status: "success",
    message:
      "Заявката е приета! Ще ти се обадим до края на деня, за да уточним бирата, доставката и депозита." +
      (result === "demo" ? DEMO_NOTE : ""),
  };
}

export async function submitContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formDataToObject(formData, ["email", "phone", "message", "website"]);
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values };
  }
  const result = await insert("contact_messages", contactRow(parsed.data));
  if (result === "failed") return { status: "error", message: SAVE_FAILED, values };
  return { status: "success", message: "Благодарим! Отговаряме до 24 часа." + (result === "demo" ? DEMO_NOTE : "") };
}

export async function getMyContact(): Promise<{ name: string; phone: string; email: string } | null> {
  const user = await currentBrowserUser();
  return user ? { name: user.full_name, phone: user.phone, email: user.email } : null;
}

export async function cancelMyReservation(id: string): Promise<{ ok: boolean; message?: string }> {
  const db = browserClient();
  if (!db || !(await currentBrowserUser())) return { ok: false, message: "Влез отново." };
  const { error } = await db.rpc("cancel_my_reservation", { target: id });
  if (error) return { ok: false, message: "Резервацията не може да бъде отказана." };
  return { ok: true };
}

export async function cancelMyKegRequest(id: string): Promise<{ ok: boolean; message?: string }> {
  const db = browserClient();
  if (!db || !(await currentBrowserUser())) return { ok: false, message: "Влез отново." };
  const { error } = await db.rpc("cancel_my_keg_request", { target: id });
  if (error) return { ok: false, message: "Заявката не може да бъде отказана." };
  return { ok: true };
}

/** Minimal session info for the header. */
export async function whoAmI(): Promise<HeaderMe | null> {
  const user = await currentBrowserUser();
  const db = browserClient();
  if (!user || !db) return null;
  const me: HeaderMe = { id: user.id, name: user.full_name, role: user.role, pending: 0, mine: {} };
  // Staff still at the code step have no access yet (RLS needs aal2): nothing to count.
  if (isStaffRole(user.role)) me.pending = user.pending ? 0 : await fetchPending(db, sofiaToday());
  else me.mine = await fetchMine(db, user.id);
  return me;
}

import type { KegRequest } from "./types";

/** What each keg request status means for the client, shown under the badge in the profile. */
export const KEG_STATUS_HINTS: Record<KegRequest["status"], string> = {
  new: "Получихме заявката. Ще ти се обадим, за да я потвърдим.",
  confirmed: "Потвърдена от бара. Очакваме те на датата.",
  delivered: "Кегът е доставен. Заявката е затворена. Наздраве!",
  returned: "Кегът е върнат. Заявката е затворена.",
  cancelled: "Заявката е отказана и затворена.",
};

/** Delivered, returned and cancelled requests are closed: nobody can change them any more. */
export const KEG_CLOSED_STATUSES: readonly KegRequest["status"][] = ["delivered", "returned", "cancelled"];

export function isKegClosed(status: KegRequest["status"]): boolean {
  return KEG_CLOSED_STATUSES.includes(status);
}

/** Statuses staff can pick for an open request. "returned" stays only for older rows that already have it. */
export const KEG_STAFF_OPTIONS: KegRequest["status"][] = ["new", "confirmed", "delivered", "cancelled"];

/**
 * A client may cancel their own request while it is still open and the party date has not
 * passed. Mirrors public.cancel_my_keg_request() in the database.
 */
export function kegCancellable(k: Pick<KegRequest, "status" | "event_date">, today: string): boolean {
  return (k.status === "new" || k.status === "confirmed") && k.event_date >= today;
}

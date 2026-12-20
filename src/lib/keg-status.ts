import type { KegRequest } from "./types";

/** What each keg request status means for the client, shown under the badge in the profile. */
export const KEG_STATUS_HINTS: Record<KegRequest["status"], string> = {
  new: "Получихме заявката. Ще ти се обадим, за да я потвърдим.",
  confirmed: "Потвърдена от бара. Очакваме те на датата.",
  delivered: "Кегът е при теб. Наздраве!",
  returned: "Кегът е върнат. Благодарим ти!",
  cancelled: "Заявката е отказана.",
};

/**
 * A client may cancel their own request while it is still open and the party date has not
 * passed. Mirrors public.cancel_my_keg_request() in the database.
 */
export function kegCancellable(k: Pick<KegRequest, "status" | "event_date">, today: string): boolean {
  return (k.status === "new" || k.status === "confirmed") && k.event_date >= today;
}

import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/admin/db-repo";
import { packageLabels, resourceFormInitial } from "@/lib/admin/form-initial";
import { adminEditHref } from "@/lib/admin/links";
import { RESOURCES } from "@/lib/admin/resources";
import type { ContactMessage, KegRequest, Reservation } from "@/lib/types";

// Shared by the server admin panel and the static GitHub Pages one.

const res = (p: Partial<Reservation>) => ({ id: "r", date: "2026-12-20", time: "19:00", guests: 2, status: "new", name: "X", phone: "1", ...p }) as Reservation;

describe("dashboard summary", () => {
  it("counts today's guests without cancelled bookings and only future new ones", () => {
    const c = summarize(
      [res({ guests: 4 }), res({ guests: 3, status: "cancelled" }), res({ date: "2026-12-19" }), res({ date: "2026-12-21", status: "confirmed" })],
      [{ id: "k", status: "new", event_date: "2026-12-30" } as KegRequest, { id: "k2", status: "returned", event_date: "2026-12-30" } as KegRequest],
      [{ id: "m", handled: false } as ContactMessage, { id: "m2", handled: true } as ContactMessage],
      "2026-12-20",
    );
    expect(c.guestsToday).toBe(4);
    expect(c.reservationsToday).toHaveLength(1);
    expect(c.newReservations).toBe(1);
    expect(c.newKegRequests).toBe(1);
    expect(c.upcomingKegs.map((k) => k.id)).toEqual(["k"]);
    expect(c.unreadMessages).toBe(1);
  });
});

describe("resource form", () => {
  it("fills defaults for a new beer and values for an existing one", () => {
    const fresh = resourceFormInitial(RESOURCES.beers, null);
    expect(fresh.title).toBe("Нов запис: бира");
    expect(fresh.initial.available).toBe("on");
    const existing = resourceFormInitial(RESOURCES.beers, { id: "1", name: "IPA", flavors: ["цитрус", "бор"], available: false });
    expect(existing.title).toBe("IPA");
    expect(existing.initial.flavors).toBe("цитрус, бор");
    expect(existing.initial.available).toBe("");
  });

  it("labels keg packages and links to the server edit page outside the demo", () => {
    expect(packageLabels([{ id: "p", name: "Парти", volume_l: 30 }])).toEqual({ p: "Парти 30 л" });
    expect(adminEditHref("beers", "abc")).toBe("/admin/beers/abc");
  });
});

import { describe, expect, it } from "vitest";
import { countPending, hasUnseen, statusMap } from "@/lib/header-news";

describe("header profile dot", () => {
  it("staff: counts only what waits in the panel", () => {
    const today = "2026-12-21";
    const reservations = [
      { status: "new", date: "2026-12-22" },
      { status: "new", date: "2026-12-20" }, // past, not waiting any more
      { status: "confirmed", date: "2026-12-22" },
    ] as const;
    const kegs = [{ status: "new" }, { status: "delivered" }] as const;
    const messages = [{ handled: false }, { handled: true }];
    expect(countPending([...reservations], [...kegs], messages, today)).toBe(3);
    expect(countPending([], [], [{ handled: true }], today)).toBe(0);
  });

  it("client: nothing new when the statuses match what they saw", () => {
    const mine = statusMap([{ id: "1", status: "confirmed" }], [{ id: "2", status: "new" }]);
    expect(hasUnseen(mine, { ...mine })).toBe(false);
  });

  it("client: a changed status is news", () => {
    expect(hasUnseen({ "r:1": "confirmed" }, { "r:1": "new" })).toBe(true);
    expect(hasUnseen({ "k:2": "cancelled" }, { "k:2": "confirmed" })).toBe(true);
  });

  it("client: their own fresh request is not news, an already handled unseen one is", () => {
    expect(hasUnseen({ "r:1": "new" }, {})).toBe(false);
    expect(hasUnseen({ "r:1": "confirmed" }, {})).toBe(true);
  });
});

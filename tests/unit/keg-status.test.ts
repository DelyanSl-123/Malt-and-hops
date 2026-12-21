import { describe, expect, it } from "vitest";
import { KEG_STATUS_HINTS, isKegClosed, kegCancellable } from "@/lib/keg-status";

describe("kegCancellable", () => {
  const today = "2026-12-20";
  it("lets the client cancel open requests for today or later", () => {
    expect(kegCancellable({ status: "new", event_date: "2026-12-24" }, today)).toBe(true);
    expect(kegCancellable({ status: "confirmed", event_date: today }, today)).toBe(true);
  });
  it("blocks past dates and requests that are already handled", () => {
    expect(kegCancellable({ status: "new", event_date: "2026-12-19" }, today)).toBe(false);
    for (const status of ["delivered", "returned", "cancelled"] as const) {
      expect(kegCancellable({ status, event_date: "2026-12-24" }, today)).toBe(false);
    }
  });
  it("explains every status", () => {
    for (const status of ["new", "confirmed", "delivered", "returned", "cancelled"] as const) {
      expect(KEG_STATUS_HINTS[status]).toBeTruthy();
    }
  });
});

describe("isKegClosed", () => {
  it("treats delivered, returned and cancelled as final", () => {
    expect(isKegClosed("delivered")).toBe(true);
    expect(isKegClosed("returned")).toBe(true);
    expect(isKegClosed("cancelled")).toBe(true);
    expect(isKegClosed("new")).toBe(false);
    expect(isKegClosed("confirmed")).toBe(false);
  });
});

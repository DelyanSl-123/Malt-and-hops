"use client";

import { useSyncExternalStore } from "react";

/** "necessary" = only what the site needs to work; "all" = also Google Maps and Instagram embeds. */
export type Consent = "necessary" | "all" | null;

const KEY = "cookie-consent";
const EVENT = "consent-change";

export function readConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "necessary" ? v : null;
  } catch {
    return null;
  }
}

export function writeConsent(value: Exclude<Consent, null> | null) {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Returns undefined during server render, so nothing consent-dependent renders before hydration. */
export function useConsent(): Consent | undefined {
  return useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);
}

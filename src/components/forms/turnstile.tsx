"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile (bot check), shown only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * The widget adds the hidden field "cf-turnstile-response" to the form; Supabase Auth checks
 * that token on sign-up once CAPTCHA protection is switched on in the Supabase dashboard.
 * Tokens are single-use, so the widget is reset after every failed submit (`resetKey`).
 */
export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export function Turnstile({ action, resetKey }: { action: string; resetKey: unknown }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !box.current) return;
    let alive = true;
    const el = box.current;
    loadTurnstile()
      .then((api) => {
        if (!alive || widget.current) return;
        widget.current = api.render(el, { sitekey: turnstileSiteKey, action, theme: "auto", language: "bg" });
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [action]);

  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [resetKey]);

  if (!turnstileSiteKey) return null;
  return <div ref={box} className="min-h-[65px]" />;
}

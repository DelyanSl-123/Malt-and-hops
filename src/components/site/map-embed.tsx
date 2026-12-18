"use client";

import { MapPin } from "lucide-react";
import { useConsent, writeConsent } from "./consent";
import { buttonClass } from "../ui/button";

/**
 * Google Maps embed, loaded only after the visitor allows third-party content (GDPR / ePrivacy).
 * Until then a branded placeholder with a directions link is shown.
 */
export function MapEmbed({ query, label, directionsUrl }: { query: string; label: string; directionsUrl: string }) {
  const consent = useConsent();
  const src = `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`;

  return (
    <div className="relative h-full min-h-[360px] overflow-hidden rounded-[var(--radius-panel)] bg-surface-2">
      {consent === "all" ? (
        <iframe
          title={`Карта: ${label}`}
          src={src}
          className="absolute inset-0 size-full border-0 grayscale-[35%] contrast-[1.05]"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <div className="absolute inset-0">
          <div
            aria-hidden
            className="absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(80deg,transparent_0_70px,var(--border)_70px_76px),repeating-linear-gradient(-12deg,transparent_0_90px,var(--border)_90px_96px)]"
          />
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div>
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-on-accent shadow-lg">
                <MapPin className="size-7" aria-hidden />
              </span>
              <p className="mx-auto mt-3 w-max rounded-lg bg-forest px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.1em] text-cream">
                {label}
              </p>
              {consent !== undefined && (
                <button
                  type="button"
                  onClick={() => writeConsent("all")}
                  className="mt-5 text-sm font-bold underline underline-offset-4 hover:text-accent-text"
                >
                  Покажи картата (Google Maps ползва бисквитки)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <a
        href={directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass("cream", "md", "absolute bottom-6 left-6")}
      >
        Упътване в Google Maps →
      </a>
    </div>
  );
}

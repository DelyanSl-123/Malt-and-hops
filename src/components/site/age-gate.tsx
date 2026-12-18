"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { LogoVideo } from "./logo";
import { buttonClass } from "../ui/button";

/**
 * 18+ confirmation, remembered for the browser session (sessionStorage).
 * Server-rendered and visible by default; an inline script in <head> sets html[data-age="ok"]
 * before first paint for visitors who already confirmed, and CSS hides the gate.
 */
export function AgeGate() {
  const [declined, setDeclined] = useState(false);

  const confirm = () => {
    try {
      sessionStorage.setItem("age-ok", "1");
    } catch {}
    document.documentElement.dataset.age = "ok";
  };

  return (
    <div
      data-age-gate
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-title"
      aria-describedby="age-desc"
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4"
    >
      <Image src="/images/friends.webp" alt="" fill priority sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-md rounded-[2rem] bg-forest p-7 text-center text-cream shadow-2xl sm:p-10">
        <div className="mx-auto aspect-square w-40 overflow-hidden rounded-2xl bg-black sm:w-48">
          <LogoVideo />
        </div>
        {declined ? (
          <>
            <h2 id="age-title" className="mt-6 font-display text-3xl font-black uppercase">
              Ще те чакаме!
            </h2>
            <p id="age-desc" className="mt-3 text-[15px] text-cream/80">
              Сайтът е само за пълнолетни. Върни се, когато навършиш 18 – Хмелко ще пази място.
            </p>
            <button type="button" onClick={() => setDeclined(false)} className={buttonClass("outline", "md", "mt-6 text-cream")}>
              Назад
            </button>
          </>
        ) : (
          <>
            <h2 id="age-title" className="mt-6 font-display text-4xl font-black uppercase sm:text-5xl">
              Над 18 си?
            </h2>
            <p id="age-desc" className="mt-3 text-[15px] text-cream/80">
              Сайтът е за пълнолетни. Влизай, наздраве!
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <button type="button" autoFocus onClick={confirm} className={buttonClass("primary", "md")}>
                Да, над 18 съм <ArrowRight className="size-4" aria-hidden />
              </button>
              <button type="button" onClick={() => setDeclined(true)} className={buttonClass("outline", "md", "text-cream")}>
                Не още
              </button>
            </div>
          </>
        )}
        <p className="mt-6 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-cream/70">
          <span className="rounded-md bg-hot px-1.5 py-0.5 text-white">18+</span>
          Пий отговорно · Запомняме избора ти за сесията
        </p>
      </div>
    </div>
  );
}

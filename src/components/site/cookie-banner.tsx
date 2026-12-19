"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useConsent, writeConsent } from "./consent";
import { buttonClass } from "../ui/button";

export function CookieBanner() {
  const consent = useConsent();
  return (
    <AnimatePresence>
      {consent === null && (
        <motion.div
          role="dialog"
          aria-live="polite"
          aria-label="Бисквитки"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-3xl rounded-[1.5rem] border border-line bg-surface p-5 text-fg shadow-2xl sm:inset-x-6 sm:bottom-6 sm:p-6"
        >
          <p className="font-display text-base font-bold">Бисквитки? Само необходимите.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Сайтът ползва само необходимото хранилище в браузъра (тема, потвърждение за възраст). Картата на Google и
            снимките от Instagram зареждаме само ако разрешиш – те поставят свои бисквитки.{" "}
            <Link href="/cookies" className="underline hover:text-fg">
              Научи повече
            </Link>
            .
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" className={buttonClass("primary", "sm")} onClick={() => writeConsent("all")}>
              Приемам всички
            </button>
            <button type="button" className={buttonClass("outline", "sm")} onClick={() => writeConsent("necessary")}>
              Само необходимите
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CookieSettingsLink() {
  return (
    <button type="button" className="hover:text-fg" onClick={() => writeConsent(null)}>
      Настройки на бисквитките
    </button>
  );
}

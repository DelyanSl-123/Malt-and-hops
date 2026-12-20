"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Phone, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NAV } from "./nav";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { InstagramIcon } from "./icons";
import { AccountLink } from "./account-link";
import { buttonClass } from "../ui/button";
import { cn } from "../ui/cn";
import { isStaticDemo } from "@/lib/base-path";
import { telHref } from "@/lib/business";

export function Header({ instagram, phone }: { instagram: string; phone: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);

  // Close the mobile menu after navigation.
  if (open && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(pathname);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 bg-header/95 text-header-fg backdrop-blur supports-[backdrop-filter]:bg-header/85">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Към съдържанието
      </a>
      <div className="container-site flex h-[72px] items-center justify-between gap-4 lg:h-[88px]">
        <Logo showName={false} markClassName="size-16 lg:size-[76px]" />
        <nav aria-label="Основна навигация" className="hidden lg:block">
          <ul className="flex items-center gap-1 xl:gap-2">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "rounded-full px-3 py-2 text-[13px] font-extrabold uppercase tracking-[0.08em] transition hover:text-accent-text",
                    isActive(item.href) && "text-accent-text",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          {phone && (
            <a
              href={telHref(phone)}
              className="grid size-11 place-items-center rounded-full transition hover:bg-white/10"
              aria-label={`Обади се: ${phone}`}
              title={phone}
              data-testid="header-call"
            >
              <Phone className="size-5" aria-hidden />
            </a>
          )}
          <ThemeToggle />
          <AccountLink />
          <a
            href={`https://www.instagram.com/${instagram}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden size-11 place-items-center rounded-full transition hover:bg-white/10 sm:grid"
            aria-label="Instagram"
          >
            <InstagramIcon className="size-5" />
          </a>
          <span className="hidden sm:block">
            <Link href="/reservations" className={buttonClass("primary", "md")}>
              Резервирай
            </Link>
          </span>
          <button
            type="button"
            onClick={() => {
              setOpenedAt(pathname);
              setOpen((v) => !v);
            }}
            className="grid size-11 place-items-center rounded-full bg-accent text-on-accent lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Затвори менюто" : "Отвори менюто"}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            aria-label="Мобилна навигация"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-0 top-full h-[calc(100dvh-72px)] overflow-y-auto bg-header px-5 pb-10 pt-4 lg:hidden"
          >
            <ul className="flex flex-col">
              {NAV.map((item, i) => (
                <motion.li
                  key={item.href}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.03 * i }}
                >
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "block border-b border-white/10 py-4 font-display text-3xl font-black uppercase",
                      isActive(item.href) && "text-accent-text",
                    )}
                  >
                    {item.label}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-3">
              <Link href="/reservations" className={buttonClass("primary", "lg")}>
                Резервирай маса
              </Link>
              {phone && (
                <a href={telHref(phone)} className={buttonClass("outline", "lg")}>
                  <Phone className="size-5" aria-hidden /> {phone}
                </a>
              )}
              {!isStaticDemo && (
                <Link href="/account" className={buttonClass("outline", "lg")}>
                  <UserRound className="size-5" aria-hidden /> Вход / Моят профил
                </Link>
              )}
              <a
                href={`https://www.instagram.com/${instagram}/`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass("outline", "lg")}
              >
                <InstagramIcon className="size-5" /> @{instagram}
              </a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

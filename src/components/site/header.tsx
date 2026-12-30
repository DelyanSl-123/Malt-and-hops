"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Menu, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NAV } from "./nav";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { InstagramIcon } from "./icons";
import { AccountLink } from "./account-link";
import { buttonClass } from "../ui/button";
import { cn } from "../ui/cn";
import { telHref } from "@/lib/business";

/** Foam on top of a filled menu glass or tile. */
function Foam({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 120 14"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute inset-x-0 top-0 h-2 w-full fill-[#fff6e0]", className)}
    >
      <path d="M0 0H120V6C112 13 104 4 94 8S78 14 68 8S50 5 40 9S22 13 14 7S4 8 0 6Z" />
    </svg>
  );
}

/** [left %, size px, seconds, delay] of the bubbles rising behind the mobile menu. */
const BUBBLES = [
  [8, 10, 9, 0], [20, 18, 12, 4], [34, 7, 8, 2], [48, 13, 11, 6], [60, 22, 14, 1],
  [70, 8, 8, 5], [79, 15, 10, 3], [88, 26, 13, 7], [94, 9, 9, 1.5],
] as const;

function Bubbles() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 top-[72px] -z-10 overflow-hidden">
      {BUBBLES.map(([left, size, duration, delay]) => (
        <span
          key={left}
          className="menu-bubble"
          style={{ left: `${left}%`, width: size, height: size, animationDuration: `${duration}s`, animationDelay: `${delay - 7}s` }}
        />
      ))}
    </div>
  );
}

/** The header ends in a wave, like the page heroes. The thin second layer has the page's colour. */
function HeaderEdge() {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 1440 28"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-full -mt-px h-4 w-full lg:h-6"
    >
      <path className="fill-(--tone)" d="M0 0H1440V14C1270 32 1130 8 950 18S640 32 470 18S180 10 0 24Z" />
      <path className="fill-header" d="M0 0H1440V8C1270 26 1130 2 950 12S640 26 470 12S180 4 0 18Z" />
    </svg>
  );
}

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

  const tone = NAV.find((item) => isActive(item.href))?.tone ?? "amber";

  return (
    <header data-tone={tone} className="sticky top-0 z-40 bg-header text-header-fg">
      <HeaderEdge />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Към съдържанието
      </a>
      <div className="container-site relative z-10 flex h-[72px] items-center justify-between gap-4 lg:h-[88px]">
        <Logo showName={false} className="self-start pt-1.5 lg:pt-2" markClassName="size-[76px] shadow-[0_6px_18px_-6px_rgb(0_0_0/0.6)] lg:size-[104px]" />
        <nav aria-label="Основна навигация" className="hidden lg:block">
          <ul className="flex items-center gap-0.5 xl:gap-1.5">
            {NAV.map(({ href, label, tone, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  data-tone={tone}
                  aria-current={isActive(href) ? "page" : undefined}
                  className="nav-glass flex h-[68px] flex-col items-center justify-center gap-1 px-2 pt-2 text-[11px] font-extrabold uppercase tracking-[0.06em] xl:px-3 xl:text-[13px]"
                >
                  <span aria-hidden className="nav-pour">
                    <Foam />
                  </span>
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  {label}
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
            className="hidden size-11 place-items-center rounded-full transition hover:bg-white/10 sm:grid lg:hidden xl:grid"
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
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {open && (
            <motion.nav
              id="mobile-menu"
              aria-label="Мобилна навигация"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-x-0 top-full isolate h-[calc(100dvh-72px)] overflow-y-auto bg-header px-5 pb-10 pt-5 lg:hidden"
            >
              <Bubbles />
              <ul className="flex flex-col">
                {NAV.map(({ href, label, tone, icon: Icon }, i) => (
                  <motion.li
                    key={href}
                    data-tone={tone}
                    className="relative"
                    initial={{ opacity: 0, x: -56 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.06 * i }}
                  >
                    <Link
                      href={href}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={cn("menu-row block py-4 font-display text-[clamp(1.5rem,7.7vw,1.875rem)] font-black leading-9 uppercase", isActive(href) && "text-accent-text")}
                    >
                      <span aria-hidden className="menu-pour" />
                      <span className="menu-label">
                        <motion.span
                          aria-hidden
                          className="menu-icon"
                          initial={{ scale: 0, rotate: -90 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.15 + 0.06 * i }}
                        >
                          <Icon className="size-7" strokeWidth={1.75} />
                        </motion.span>
                        {label}
                      </span>
                    </Link>
                    <motion.span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-px origin-left bg-current/15"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.5, delay: 0.1 + 0.06 * i }}
                    />
                  </motion.li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3">
                <Link href="/reservations" className={buttonClass("primary", "lg")}>
                  Резервирай маса
                </Link>
                {phone && (
                  <a href={telHref(phone)} className={buttonClass("outline", "lg")}>
                    <Phone className="size-5" aria-hidden /> {phone}
                  </a>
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
      </MotionConfig>
    </header>
  );
}

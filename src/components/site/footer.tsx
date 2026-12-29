import Link from "next/link";
import { getCurrentYear, getSettings } from "@/lib/data";
import { Logo } from "./logo";
import { SocialIcon } from "./social-icon";
import { socialLinks, telHref } from "@/lib/business";
import { CookieSettingsLink } from "./cookie-banner";

const BROWSE = [
  { href: "/beers", label: "Бири" },
  { href: "/breweries", label: "Пивоварни" },
  { href: "/events", label: "Събития" },
  { href: "/kegs", label: "Кегове под наем" },
  { href: "/gallery", label: "Галерия" },
];

export async function Footer() {
  const [s, year] = await Promise.all([getSettings(), getCurrentYear()]);
  return (
    <footer className="bg-section-alt text-fg">
      <div className="container-site grid gap-10 pb-8 pt-14 md:grid-cols-[1fr_auto] md:pt-16">
        <div className="flex max-w-xl items-center gap-5 md:gap-8">
          <Logo showName={false} className="shrink-0" markClassName="size-24 sm:size-28 md:size-32" />
          <div>
            <p className="text-[15px] leading-relaxed text-muted">{s.tagline}</p>
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-3" aria-label="Профили">
              {socialLinks(s).map((l) => (
                <li key={l.key}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.1em] text-accent-text hover:underline"
                  >
                    <span className="grid size-11 place-items-center rounded-full bg-surface-2">
                      <SocialIcon kind={l.key} className="size-5 text-fg" />
                    </span>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:gap-16">
          <nav aria-label="Разгледай">
            <h2 className="label text-accent-text">Разгледай</h2>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              {BROWSE.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-accent-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0">
            <h2 className="label text-accent-text">Посети ни</h2>
            <address className="mt-4 space-y-2.5 text-[15px] not-italic">
              <p>
                {s.address}, {s.city}
                {s.address_note && <span className="block text-sm text-muted">Пояснение: {s.address_note}</span>}
              </p>
              <p>{s.hours}</p>
              <p>
                <a href={telHref(s.phone)} className="hover:text-accent-text">
                  {s.phone}
                </a>
              </p>
              <p>
                <a href={`mailto:${s.email}`} className="[overflow-wrap:anywhere] hover:text-accent-text">
                  {s.email}
                </a>
              </p>
            </address>
          </div>
        </div>
      </div>
      <div className="container-site">
        <div className="flex flex-col gap-4 border-t border-line py-6 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
          <p className="flex items-start gap-3">
            <span className="rounded-md bg-hot px-2 py-0.5 text-[11px] font-extrabold text-white">18+</span>
            <span>Пий отговорно. Алкохол се продава само на лица над 18 г. Не шофирай след употреба на алкохол.</span>
          </p>
          <p className="flex flex-wrap gap-x-2">
            <span>
              © {year} {s.name}
            </span>
            ·
            <Link href="/terms" className="hover:text-fg">
              Общи условия
            </Link>
            ·
            <Link href="/privacy" className="hover:text-fg">
              Поверителност
            </Link>
            ·
            <Link href="/cookies" className="hover:text-fg">
              Бисквитки
            </Link>
            ·
            <CookieSettingsLink />
          </p>
        </div>
        <p className="border-t border-line py-4 text-center text-[13px] text-muted">
          Изработка:{" "}
          <a
            href="https://delio.bg"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-fg hover:text-accent-text hover:underline"
          >
            DÉLIO Technologies
          </a>
        </p>
      </div>
    </footer>
  );
}

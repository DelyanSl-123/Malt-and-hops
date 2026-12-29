import type { Metadata } from "next";
import type { SVGProps } from "react";
import { Clock, MapPin, Phone } from "lucide-react";
import { getSettings } from "@/lib/data";
import { ContactForm } from "@/components/forms/contact-form";
import { Backdrop } from "@/components/site/botanicals";
import { PageHero } from "@/components/site/page-hero";
import { MapEmbed } from "@/components/site/map-embed";
import { SocialIcon } from "@/components/site/social-icon";
import { socialLinks, telHref } from "@/lib/business";

const SOCIAL_SUB = {
  instagram: "Всяка вечер в stories",
  facebook: "Новини и събития",
  google: "Отзиви и упътване",
} as const;

export const metadata: Metadata = {
  title: "Контакти",
  description: "Адрес, работно време, телефон и карта до Малц & Хмел в Силистра.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getSettings();
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.map_query)}`;
  const items = [
    { icon: MapPin, title: `${s.address}, ${s.city}`, sub: s.address_note ? `Пояснение: ${s.address_note}` : "", href: directions },
    { icon: Clock, title: s.hours, sub: s.hours_note },
    { icon: Phone, title: s.phone, sub: "Групи 10+ – обади се", href: telHref(s.phone) },
    ...socialLinks(s).map((l) => ({
      icon: (p: SVGProps<SVGSVGElement>) => <SocialIcon kind={l.key} {...p} />,
      title: l.label,
      sub: SOCIAL_SUB[l.key],
      href: l.href,
    })),
  ];
  return (
    <>
      <PageHero
        tone="bottle"
        eyebrow="Ела на по бира"
        title="Контакти"
        lead="Мини за една халба, пиши ни или звънни. Ще се радваме да се видим."
        image="/images/interior.webp"
      />
      <div data-tone="bottle" className="relative isolate">
        <Backdrop />
        <div className="container-site grid gap-10 pb-24 pt-8 md:pt-10 lg:grid-cols-2 lg:gap-12">
          <div>
            <ul className="space-y-4">
              {items.map((it) => {
                const body = (
                  <>
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2 text-accent">
                      <it.icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="heading block text-xl">{it.title}</span>
                      <span className="text-sm text-muted">{it.sub}</span>
                    </span>
                  </>
                );
                return (
                  <li key={it.title}>
                    {it.href ? (
                      <a
                        href={it.href}
                        target={it.href.startsWith("http") ? "_blank" : undefined}
                        rel={it.href.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4 transition hover:bg-surface-2"
                      >
                        {body}
                      </a>
                    ) : (
                      <div className="flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-4">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-8">
              <ContactForm />
            </div>
          </div>
          <div className="min-h-[420px] lg:min-h-[700px]">
            <MapEmbed query={`${s.map_query}`} label={s.name} directionsUrl={directions} />
          </div>
        </div>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import { Check, Snowflake, Truck, Undo2 } from "lucide-react";
import { getBeers, getKegPackages, getSettings } from "@/lib/data";
import { formatPrice } from "@/lib/format";
import { KegForm } from "@/components/forms/keg-form";
import { Backdrop } from "@/components/site/botanicals";
import { PageHero } from "@/components/site/page-hero";
import { WaveBand } from "@/components/site/wave";
import { buttonClass } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { JsonLd } from "@/components/site/json-ld";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Кегове под наем за партита",
  description: "Наеми кег с крафт бира за парти, рожден ден или фирмено събитие: 20, 30 или 50 литра с охладител, кран и CO₂. Доставка и монтаж.",
  alternates: { canonical: "/kegs" },
};

const STEPS = [
  { icon: Check, title: "Заявяваш", text: "Избираш кег, бира и дата. Звъним ти до края на деня." },
  { icon: Truck, title: "Доставяме", text: "Носим кега, охладителя и CO₂, монтираме и показваме как се налива." },
  { icon: Snowflake, title: "Наздраве", text: "Студена бира от кран през цялото парти. Без кашони и бутилки." },
  { icon: Undo2, title: "Взимаме обратно", text: "Прибираме оборудването на следващия ден и връщаме депозита." },
];

export default async function KegsPage() {
  const [packages, beers, s] = await Promise.all([getKegPackages(), getBeers(), getSettings()]);
  return (
    <>
      <PageHero
        tone="stout"
        eyebrow="Кегове под наем"
        title="Барът идва на твоето парти"
        lead="Рожден ден, фирмено парти, сватба или двор с приятели – наеми кег с крафт бира, ние носим всичко останало."
        image="/images/hero-toast.webp"
      >
        <a href="#zayavka" className={buttonClass("primary", "lg")}>
          Заяви кег
        </a>
      </PageHero>

      <div data-tone="amber" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-14 pt-10 md:pb-20">
          <ul className="grid gap-4 md:grid-cols-3">
            {packages.map((p, i) => (
              <li key={p.id}>
                <Reveal delay={i * 0.08} className="flex h-full flex-col overflow-hidden rounded-[var(--radius-panel)] bg-surface">
                  <div className="relative aspect-[16/10]">
                    <Image src={p.image_url} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
                    <span className="absolute left-4 top-4 rounded-full bg-accent px-4 py-2 font-display text-lg font-black text-on-accent">
                      {p.volume_l} л
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h2 className="heading text-2xl">{p.name}</h2>
                    <p className="mt-1 text-muted">{p.description}</p>
                    <p className="mt-1 text-sm text-muted">~{p.servings} халби по 0,5 л</p>
                    <ul className="mt-5 space-y-2 text-[15px]">
                      {p.includes.map((inc) => (
                        <li key={inc} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden /> {inc}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto flex items-end justify-between pt-6">
                      <p className="font-display text-3xl font-black text-accent-text">{formatPrice(p.price_eur)}</p>
                      <p className="text-sm text-muted">депозит {formatPrice(p.deposit_eur)}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <WaveBand tone="copper" aria-labelledby="how">
        <h2 id="how" className="display-l">
          Как става
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((st, i) => (
            <li key={st.title} className="rounded-[var(--radius-card)] bg-surface p-6">
              <span className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-full bg-accent text-on-accent">
                  <st.icon className="size-5" aria-hidden />
                </span>
                <span className="font-display text-sm font-bold text-muted">0{i + 1}</span>
              </span>
              <p className="heading mt-4 text-xl">{st.title}</p>
              <p className="mt-2 text-muted">{st.text}</p>
            </li>
          ))}
        </ol>
      </WaveBand>

      <div data-tone="amber" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-24 pt-10">
          <section id="zayavka" className="grid scroll-mt-28 gap-10 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="order">
            <div>
              <h2 id="order" className="display-l">
                Заяви кег
              </h2>
              <p className="mt-4 text-lg text-muted">
                Нужни са ни поне 2 дни за подготовка. Доставяме в {s.city} и околностите; извън града – по договаряне.
              </p>
              <ul className="mt-6 space-y-2 text-muted">
                <li>• Цената е за кега с бирата и оборудването за 24 часа.</li>
                <li>• Депозитът за оборудването се връща при прибиране.</li>
                <li>• Не продаваме алкохол на лица под 18 г.</li>
              </ul>
              <p className="mt-6 text-sm text-muted">
                Въпроси? Звънни на{" "}
                <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="font-bold text-accent-text">
                  {s.phone}
                </a>
              </p>
            </div>
            <KegForm packages={packages} beerNames={beers.map((b) => b.name)} />
          </section>
        </div>
      </div>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Кегове с крафт бира под наем",
          provider: { "@type": "BarOrPub", name: s.name, url: absoluteUrl("/") },
          areaServed: s.city,
          offers: packages.map((p) => ({
            "@type": "Offer",
            name: `${p.name} ${p.volume_l} л`,
            price: p.price_eur.toFixed(2),
            priceCurrency: "EUR",
          })),
        }}
      />
    </>
  );
}

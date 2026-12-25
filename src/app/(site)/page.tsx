import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Play } from "lucide-react";
import {
  getBeers,
  getFeaturedBeers,
  getGallery,
  getKegPackages,
  getReviews,
  getSettings,
  getUpcomingEvents,
} from "@/lib/data";
import { beersLabel, formatPrice } from "@/lib/format";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { BeerCard } from "@/components/site/beer-card";
import { EventCard } from "@/components/site/event-card";
import { StyleMarquee } from "@/components/site/marquee";
import { LogoVideo } from "@/components/site/logo";
import { InstagramFeed } from "@/components/site/instagram-feed";
import { PourVideo } from "@/components/site/pour-video";
import { ReviewsSection } from "@/components/site/reviews-section";

export const metadata: Metadata = { alternates: { canonical: "/" } };
import { withBasePath } from "@/lib/base-path";

export default async function HomePage() {
  const [settings, beers, featured, events, gallery, kegs, reviews] =
    await Promise.all([
      getSettings(),
      getBeers(),
      getFeaturedBeers(4),
      getUpcomingEvents(),
      getGallery(),
      getKegPackages(),
      getReviews(),
    ]);
  const onTap = beers.filter((b) => b.on_tap).length;
  const cheapestKeg = kegs.length
    ? Math.min(...kegs.map((k) => k.price_eur))
    : null;

  return (
    <>
      {/* Hero */}
      <section className="relative isolate min-h-[620px] overflow-hidden bg-black text-cream md:min-h-[780px]">
        {/* Phones: a 4:3 crop at the top keeps the glasses and people in view; md+: full-bleed. */}
        {settings.hero_video_url ? (
          <video
            className="absolute inset-x-0 top-0 -z-10 aspect-[4/3] w-full object-cover object-[48%_center] sm:aspect-[16/10] md:inset-0 md:aspect-auto md:size-full md:object-center"
            src={withBasePath(settings.hero_video_url)}
            poster={withBasePath("/images/hero-toast.webp")}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden
          />
        ) : (
          <div className="absolute inset-x-0 top-0 -z-10 aspect-[4/3] overflow-hidden sm:aspect-[16/10] md:inset-0 md:aspect-auto">
            <div className="absolute inset-0 md:animate-kenburns">
              <Image
                src="/images/hero-toast.webp"
                alt=""
                fill
                priority
                fetchPriority="high"
                sizes="100vw"
                className="object-cover object-[48%_center] md:object-center"
              />
            </div>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 -z-10 aspect-[4/3] bg-gradient-to-b from-transparent via-black/10 to-black sm:aspect-[16/10] md:hidden" />
        <div className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-black/80 via-black/45 to-black/10 md:block" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-black/60 to-transparent" />

        <div className="container-site flex min-h-[620px] flex-col justify-end pb-14 pt-[calc(75vw-5rem)] sm:pt-[calc(62.5vw-5rem)] md:min-h-[780px] md:pt-24 md:justify-center md:pb-20">
          <Reveal>
            <h1 className="font-display text-[clamp(3.25rem,11vw,8.5rem)] font-black uppercase leading-[0.92] tracking-[-0.03em]">
              <span className="block">Крафт.</span>
              <span className="block">Хмел.</span>
              <span className="block text-accent">Кеф.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-md text-lg text-cream/85">
              {onTap} бири на кран от независими български пивоварни. Ела за
              една, остани за вечерта.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <LinkButton href="/reservations" size="lg" arrow>
                Резервирай маса
              </LinkButton>
              <Link
                href="/gallery"
                className="group flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.1em]"
              >
                <span className="grid size-14 place-items-center rounded-full bg-accent text-on-accent transition group-hover:scale-105">
                  <Play className="size-5 fill-current" aria-hidden />
                </span>
                Гледай атмосферата
              </Link>
            </div>
          </Reveal>
        </div>

        <Reveal
          className="absolute bottom-16 right-14 hidden rotate-[4deg] lg:block"
          delay={0.3}
        >
          <Link
            href="/beers"
            className="block w-64 rounded-[1.75rem] bg-accent p-3 text-forest shadow-2xl transition hover:rotate-[-2deg]"
          >
            <div className="aspect-square overflow-hidden rounded-[1.25rem] bg-black">
              <LogoVideo />
            </div>
            <p className="pb-1 pt-3 text-center font-display text-lg font-bold">
              {beersLabel(onTap)} на кран
            </p>
          </Link>
        </Reveal>
      </section>

      <StyleMarquee />

      {/* Top of the week */}
      <section
        className="home-band container-site py-16 md:py-24"
        aria-labelledby="top-title"
      >
        <SectionHeading
          id="top-title"
          eyebrow="На кран сега"
          title="Топ на седмицата"
          action={
            <LinkButton href="/beers" variant="outline" arrow>
              Цялото меню
            </LinkButton>
          }
        />
        <ul className="relative -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden px-5 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-4">
          {featured.map((beer, i) => (
            <li
              key={beer.id}
              className="w-[78%] shrink-0 snap-start sm:w-[45%] md:w-auto"
            >
              <Reveal delay={i * 0.06} className="h-full">
                <BeerCard beer={beer} />
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Beer being poured (portrait video) */}
      <section
        className="home-band container-site py-16 md:py-24"
        aria-labelledby="pour-title"
      >
        <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
          <Reveal className="mx-auto w-full max-w-[26rem] md:mr-0">
            <PourVideo />
          </Reveal>
          <Reveal delay={0.1}>
            <p className="eyebrow">Прясно от крана</p>
            <h2 id="pour-title" className="display-l mt-3">
              Твоята вече се налива
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted">
              Студена, с гъста пяна и точно навреме.
            </p>
            <LinkButton href="/reservations" className="mt-8" arrow>
              Запази маса
            </LinkButton>
          </Reveal>
        </div>
      </section>

      {/* Kegs for parties */}
      <section
        className="home-band container-site py-16 md:py-24"
        aria-labelledby="kegs-title"
      >
        <Reveal>
          <div className="relative grid overflow-hidden rounded-[var(--radius-panel)] bg-surface ring-1 ring-line md:grid-cols-2">
            <div className="flex flex-col justify-center p-8 md:p-14">
              <p className="eyebrow">Ново · Кегове под наем</p>
              <h2 id="kegs-title" className="display-l mt-3">
                Барът идва на твоето парти
              </h2>
              <p className="mt-4 max-w-md text-lg text-muted">
                Кег с любимата ти крафт бира, охладител с кран и CO₂. Ти каниш
                хората – ние носим бирата.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {kegs.map((k) => (
                  <span
                    key={k.id}
                    className="rounded-full bg-surface-2 px-4 py-2 text-sm font-bold"
                  >
                    {k.volume_l} л · ~{k.servings} халби
                  </span>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <LinkButton href="/kegs" arrow>
                  Наеми кег
                </LinkButton>
                {cheapestKeg !== null && (
                  <p className="text-sm text-muted">
                    от{" "}
                    <span className="font-display text-xl font-bold text-accent-text">
                      {formatPrice(cheapestKeg)}
                    </span>
                  </p>
                )}
              </div>
            </div>
            <div className="relative min-h-[280px]">
              <Image
                src="/images/flight.webp"
                alt="Дегустационен сет крафт бира"
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </Reveal>
      </section>

      {/* Events */}
      {events.length > 0 && (
        <section
          className="home-band container-site py-16 md:py-24"
          aria-labelledby="events-title"
        >
          <SectionHeading
            id="events-title"
            eyebrow="Предстои"
            title="Събития"
            action={
              <LinkButton href="/events" variant="outline" arrow>
                Целият календар
              </LinkButton>
            }
          />
          <ul className="mt-10 grid gap-8 md:grid-cols-3 md:gap-5">
            {events.slice(0, 3).map((ev, i) => (
              <li key={ev.id}>
                <Reveal delay={i * 0.08}>
                  <EventCard event={ev} />
                </Reveal>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReviewsSection reviews={reviews} facebookUrl={settings.facebook_url} />

      {/* Gallery preview */}
      {gallery.length > 0 && (
        <section
          className="home-band container-site py-16 md:py-24"
          aria-labelledby="gallery-title"
        >
          <SectionHeading
            id="gallery-title"
            eyebrow="Атмосфера"
            title="Галерия"
            action={
              <LinkButton href="/gallery" variant="outline" arrow>
                Всички снимки
              </LinkButton>
            }
          />
          <div className="mt-10 columns-2 gap-3 md:columns-4 md:gap-4">
            {gallery.slice(0, 8).map((g, i) => (
              <Link
                key={g.id}
                href="/gallery"
                className="group relative mb-3 block overflow-hidden rounded-[var(--radius-card)] md:mb-4"
              >
                <Image
                  src={g.poster_url ?? g.url}
                  alt={g.alt}
                  width={600}
                  height={[760, 600, 840, 520, 560, 700, 620, 760][i % 8]}
                  sizes="(min-width: 768px) 25vw, 50vw"
                  className="w-full object-cover transition duration-700 group-hover:scale-105"
                  style={{
                    aspectRatio: `600 / ${[760, 600, 840, 520, 560, 700, 620, 760][i % 8]}`,
                  }}
                />
                {g.kind === "video" && (
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid size-14 place-items-center rounded-full bg-accent/90 text-on-accent">
                      <Play className="size-5 fill-current" aria-hidden />
                    </span>
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      <Suspense>
        <InstagramFeed />
      </Suspense>

      {/* Reservation CTA */}
      <section className="home-band container-site py-16 md:py-24">
        <Reveal>
          <div className="grid overflow-hidden rounded-[var(--radius-panel)] bg-accent text-forest md:grid-cols-[0.9fr_1.1fr]">
            <div className="relative min-h-[320px]">
              <Image
                src="/images/bartender.webp"
                alt="Барманка подава халба бира"
                fill
                sizes="(min-width: 768px) 45vw, 100vw"
                className="object-cover object-top"
              />
            </div>
            <div className="flex flex-col justify-center p-8 md:p-16">
              <h2 className="display-l">Маса за петък?</h2>
              <p className="mt-4 text-lg font-semibold">
                Запази за 30 секунди. Потвърждаваме до 15 минути.
              </p>
              <Link
                href="/reservations"
                className={buttonClass("cream", "md", "mt-8 self-start")}
              >
                Запази маса →
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

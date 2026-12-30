import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { getBeers, getBreweries } from "@/lib/data";
import { beersLabel } from "@/lib/format";
import { beerStyleColor } from "@/lib/beer-style";
import { Backdrop } from "@/components/site/botanicals";
import { HeroFact, PageHero } from "@/components/site/page-hero";
import { TONES } from "@/components/site/wave";
import { cn } from "@/components/ui/cn";
import { Reveal } from "@/components/ui/reveal";

export const metadata: Metadata = {
  title: "Пивоварни",
  description: "Независимите български пивоварни, чиито бири наливаме: профили, градове и бирите им на кран.",
  alternates: { canonical: "/breweries" },
};

export default async function BreweriesPage() {
  const [breweries, beers] = await Promise.all([getBreweries(), getBeers()]);
  return (
    <>
      <PageHero
        tone="copper"
        eyebrow="Хората зад чашата"
        title="Пивоварните"
        lead="Малки български пивоварни, които варят с характер. Виж кои са и какво тяхно наливаме."
        image="/images/hops.webp"
        imageClass="object-center"
      >
        <HeroFact>{breweries.length} независими пивоварни</HeroFact>
      </PageHero>
      <div data-tone="copper" className="relative isolate">
        <Backdrop />
        <ul className="container-site space-y-8 pb-24 pt-10 md:space-y-12 md:pt-14">
          {breweries.map((b, i) => {
            const own = beers.filter((beer) => beer.brewery_id === b.id);
            return (
              <li key={b.id}>
                <Reveal>
                  <article
                    data-tone={TONES[i % TONES.length]}
                    className="tone-fill group relative grid overflow-hidden rounded-[var(--radius-panel)] md:grid-cols-2"
                  >
                    <div className={cn("relative aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[400px]", i % 2 === 1 && "md:order-last")}>
                      <Image
                        src={b.image_url}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 50vw, 100vw"
                        className="object-cover transition duration-700 group-hover:scale-105"
                      />
                      <span className="absolute left-5 top-5 rounded-full bg-cream px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-forest">
                        {beersLabel(own.length)}
                      </span>
                    </div>
                    <div className="flex flex-col justify-center p-6 md:p-12">
                      <p className="flex items-center gap-2 font-bold">
                        <MapPin className="size-5" aria-hidden /> {b.city}
                        {b.founded && <span>· от {b.founded} г.</span>}
                      </p>
                      <h2 className="display-l mt-3">
                        <Link href={`/breweries/${b.slug}`} className="after:absolute after:inset-0 after:rounded-[var(--radius-panel)]">
                          {b.name}
                        </Link>
                      </h2>
                      <p className="mt-4 max-w-lg text-lg leading-relaxed">{b.description}</p>
                      {own.length > 0 && (
                        <ul className="mt-6 flex flex-wrap gap-2" aria-label={`Бири от ${b.name}`}>
                          {own.slice(0, 5).map((beer) => (
                            <li key={beer.id} className="relative z-10">
                              <Link
                                href={`/beers/${beer.slug}`}
                                className="flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2 text-sm font-bold transition hover:brightness-125"
                              >
                                <span
                                  className="size-3 rounded-full ring-1 ring-cream/60"
                                  style={{ background: beerStyleColor(beer.style).beer }}
                                  aria-hidden
                                />
                                {beer.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

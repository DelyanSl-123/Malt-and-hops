import type { Metadata } from "next";
import { Suspense } from "react";
import { getBeers, getBreweries } from "@/lib/data";
import { beersLabel } from "@/lib/format";
import { BeerCatalog } from "@/components/site/beer-catalog";
import { BeerCard } from "@/components/site/beer-card";
import { Backdrop } from "@/components/site/botanicals";
import { HeroFact, PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = {
  title: "Бирено меню",
  description: "Всички крафт бири на кран и в бутилка: търси и филтрирай по стил, пивоварна, вкус, алкохол (ABV) и горчивина (IBU).",
  alternates: { canonical: "/beers" },
};

export default async function BeersPage() {
  const [beers, breweries] = await Promise.all([getBeers(), getBreweries()]);
  const onTap = beers.filter((b) => b.on_tap).length;
  return (
    <>
      <PageHero
        tone="amber"
        eyebrow="Бирено меню"
        title="Бирите"
        lead="Светли, тъмни, кисели и хмелни. Избери чаша по цвят или питай бармана."
        image="/images/pour.webp"
        imageClass="object-[50%_35%]"
      >
        <HeroFact>{beersLabel(onTap)} на кран</HeroFact>
      </PageHero>
      <div data-tone="amber" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-24 pt-8 md:pt-10">
          <Suspense
            fallback={
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {beers.map((b) => (
                  <li key={b.id}>
                    <BeerCard beer={b} colorful />
                  </li>
                ))}
              </ul>
            }
          >
            <BeerCatalog beers={beers} breweries={breweries} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

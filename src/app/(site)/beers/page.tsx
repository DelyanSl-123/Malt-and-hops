import type { Metadata } from "next";
import { Suspense } from "react";
import { getBeers, getBreweries } from "@/lib/data";
import { beersLabel } from "@/lib/format";
import { BeerCatalog } from "@/components/site/beer-catalog";
import { BeerCard } from "@/components/site/beer-card";

export const metadata: Metadata = {
  title: "Бирено меню",
  description: "Всички крафт бири на кран и в бутилка: търси и филтрирай по стил, пивоварна, вкус, алкохол (ABV) и горчивина (IBU).",
  alternates: { canonical: "/beers" },
};

export default async function BeersPage() {
  const [beers, breweries] = await Promise.all([getBeers(), getBreweries()]);
  const onTap = beers.filter((b) => b.on_tap).length;
  return (
    <div className="container-site pb-24 pt-12 md:pt-16">
      <p className="eyebrow mb-3">{beersLabel(onTap)} на кран</p>
      <h1 className="display-xl">Бирите</h1>
      <div className="mt-8">
        <Suspense
          fallback={
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {beers.map((b) => (
                <li key={b.id}>
                  <BeerCard beer={b} />
                </li>
              ))}
            </ul>
          }
        >
          <BeerCatalog beers={beers} breweries={breweries} />
        </Suspense>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { getBeers, getBreweries } from "@/lib/data";
import { beersLabel } from "@/lib/format";
import { Reveal } from "@/components/ui/reveal";

export const metadata: Metadata = {
  title: "Пивоварни",
  description: "Независимите български пивоварни, чиито бири наливаме: профили, градове и бирите им на кран.",
  alternates: { canonical: "/breweries" },
};

export default async function BreweriesPage() {
  const [breweries, beers] = await Promise.all([getBreweries(), getBeers()]);
  const count = (id: string) => beers.filter((b) => b.brewery_id === id).length;
  return (
    <div className="container-site pb-24 pt-12 md:pt-16">
      <p className="eyebrow mb-3">{breweries.length} независими пивоварни</p>
      <h1 className="display-xl">Пивоварните</h1>
      <ul className="mt-10 grid gap-5 md:grid-cols-2">
        {breweries.map((b, i) => (
          <li key={b.id}>
            <Reveal delay={(i % 2) * 0.08}>
              <Link
                href={`/breweries/${b.slug}`}
                className="group relative block aspect-[4/3] overflow-hidden rounded-[var(--radius-panel)] bg-surface sm:aspect-[16/9] md:aspect-[652/380]"
              >
                <Image src={b.image_url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <span className="absolute right-6 top-6 rounded-full bg-accent px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-on-accent">
                  {beersLabel(count(b.id))}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-6 text-cream md:p-8">
                  <h2 className="font-display text-3xl font-black uppercase md:text-[2.5rem]">{b.name}</h2>
                  <p className="mt-2 flex items-center gap-2 text-lg">
                    <MapPin className="size-5 text-accent" aria-hidden /> {b.city}
                  </p>
                </div>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}

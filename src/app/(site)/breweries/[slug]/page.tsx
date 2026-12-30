import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { getBreweries, getBrewery } from "@/lib/data";
import { Backdrop } from "@/components/site/botanicals";
import { WaveEdge } from "@/components/site/wave";
import { BeerCard } from "@/components/site/beer-card";

export async function generateStaticParams() {
  const breweries = await getBreweries();
  return breweries.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/breweries/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getBrewery(slug);
  if (!data) return { title: "Пивоварната не е намерена" };
  return {
    title: `${data.brewery.name} (${data.brewery.city})`,
    description: data.brewery.description,
    alternates: { canonical: `/breweries/${slug}` },
    openGraph: { images: [{ url: data.brewery.image_url }] },
  };
}

export default async function BreweryPage({ params }: PageProps<"/breweries/[slug]">) {
  const { slug } = await params;
  const data = await getBrewery(slug);
  if (!data) notFound();
  const { brewery, beers } = data;
  return (
    <article>
      <header className="relative isolate flex min-h-[420px] items-end overflow-hidden bg-black text-cream md:min-h-[520px]">
        <Image src={brewery.image_url} alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-80" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
        <div className="container-site pb-20 pt-24 md:pb-28">
          <Link href="/breweries" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-cream/80 hover:text-cream">
            <ArrowLeft className="size-4" aria-hidden /> Всички пивоварни
          </Link>
          <h1 className="display-xl">{brewery.name}</h1>
          <p className="mt-3 flex items-center gap-2 text-lg">
            <MapPin className="size-5 text-accent" aria-hidden /> {brewery.city}
            {brewery.founded && <span className="text-cream/70">· от {brewery.founded} г.</span>}
          </p>
        </div>
        <WaveEdge className="fill-bg-page" />
      </header>
      <div data-tone="copper" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-24 pt-12">
          <p className="max-w-3xl text-xl leading-relaxed text-muted">{brewery.description}</p>
          {brewery.website && (
            <a
              href={brewery.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block font-bold text-accent-text underline underline-offset-4"
            >
              Сайт на пивоварната
            </a>
          )}
          <h2 className="display-l mt-14 text-3xl md:text-4xl">Бирите им при нас</h2>
          {beers.length ? (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {beers.map((b) => (
                <li key={b.id}>
                  <BeerCard beer={b} colorful />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-muted">В момента нямаме тяхна бира на кран. Питай бармана кога идва следващата.</p>
          )}
        </div>
      </div>
    </article>
  );
}

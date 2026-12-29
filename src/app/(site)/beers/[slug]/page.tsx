import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { getBeer, getBeers } from "@/lib/data";
import { formatAbv, formatPrice } from "@/lib/format";
import { absoluteUrl } from "@/lib/site";
import { BeerCard } from "@/components/site/beer-card";
import { Backdrop } from "@/components/site/botanicals";
import { LinkButton } from "@/components/ui/button";
import { JsonLd } from "@/components/site/json-ld";

export async function generateStaticParams() {
  const beers = await getBeers();
  return beers.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/beers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const beer = await getBeer(slug);
  if (!beer) return { title: "Бирата не е намерена" };
  return {
    title: `${beer.name} – ${beer.style}, ${beer.brewery?.name ?? ""}`,
    description: `${beer.description} ${formatAbv(beer.abv)} · IBU ${beer.ibu} · ${formatPrice(beer.price_eur)}.`,
    alternates: { canonical: `/beers/${beer.slug}` },
    openGraph: { images: [{ url: beer.image_url }] },
  };
}

function Meter({ label, value, max, display }: { label: string; value: number; max: number; display: string }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] font-extrabold uppercase tracking-[0.1em]">
        <span className="text-muted">{label}</span>
        <span>{display}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-surface-2" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

export default async function BeerPage({ params }: PageProps<"/beers/[slug]">) {
  const { slug } = await params;
  const [beer, all] = await Promise.all([getBeer(slug), getBeers()]);
  if (!beer) notFound();
  const similar = all.filter((b) => b.id !== beer.id && (b.style === beer.style || b.brewery_id === beer.brewery_id)).slice(0, 3);

  return (
    <div data-tone="amber" className="relative isolate">
      <Backdrop />
      <article className="container-site pb-24 pt-10 md:pt-14">
        <Link href="/beers" className="inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Към менюто
        </Link>
        <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="relative aspect-square overflow-hidden rounded-[var(--radius-panel)] bg-black">
            <Image
              src={beer.image_url}
              alt={`${beer.name} – ${beer.style}`}
              fill
              priority
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            <span className="absolute left-5 top-5 rounded-full bg-accent px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] text-on-accent">
              {beer.style}
            </span>
          </div>
          <div className="flex flex-col justify-center">
            {beer.brewery && (
              <Link href={`/breweries/${beer.brewery.slug}`} className="eyebrow hover:underline">
                {beer.brewery.name} · {beer.brewery.city}
              </Link>
            )}
            <h1 className="display-l mt-3">{beer.name}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">{beer.description}</p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Вкус">
              {beer.flavors.map((f) => (
                <li key={f} className="rounded-full border border-line px-4 py-1.5 text-sm font-bold">
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <Meter label="Алкохол (ABV)" value={beer.abv} max={12} display={formatAbv(beer.abv)} />
              <Meter label="Горчивина (IBU)" value={beer.ibu} max={100} display={String(beer.ibu)} />
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6 rounded-[var(--radius-card)] bg-surface p-5">
              <div>
                <p className="font-display text-3xl font-black text-accent-text">{formatPrice(beer.price_eur)}</p>
                <p className="text-sm text-muted">
                  {beer.volume_ml} мл · {beer.on_tap ? "на кран" : "в бутилка"}
                </p>
              </div>
              <LinkButton href="/reservations" arrow className="ml-auto">
                Запази маса
              </LinkButton>
            </div>
            {beer.brewery && (
              <p className="mt-5 flex items-center gap-2 text-sm text-muted">
                <MapPin className="size-4 text-accent" aria-hidden /> Сварена в {beer.brewery.city}
              </p>
            )}
          </div>
        </div>

        {similar.length > 0 && (
          <section className="mt-20" aria-labelledby="similar-title">
            <h2 id="similar-title" className="display-l text-3xl md:text-4xl">
              Ще ти хареса и
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((b) => (
                <li key={b.id}>
                  <BeerCard beer={b} colorful />
                </li>
              ))}
            </ul>
          </section>
        )}

        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Product",
            name: beer.name,
            description: beer.description,
            image: absoluteUrl(beer.image_url),
            brand: beer.brewery ? { "@type": "Brand", name: beer.brewery.name } : undefined,
            category: beer.style,
            offers: {
              "@type": "Offer",
              price: beer.price_eur.toFixed(2),
              priceCurrency: "EUR",
              availability: "https://schema.org/InStoreOnly",
            },
          }}
        />
      </article>
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import { beerStyleColor } from "@/lib/beer-style";
import { formatAbv, formatPrice } from "@/lib/format";
import type { BeerWithBrewery } from "@/lib/types";
import { Tag } from "../ui/chip";

export function BeerCard({ beer, priority = false, colorful = false }: { beer: BeerWithBrewery; priority?: boolean; colorful?: boolean }) {
  // Colourful cards take their frame and label from the colour of the beer itself.
  const color = colorful ? beerStyleColor(beer.style) : null;
  return (
    <article className="group relative flex h-full flex-col rounded-[var(--radius-card)] bg-surface p-2.5 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-24px_rgba(0,0,0,0.6)]"
      style={color ? { backgroundImage: `linear-gradient(165deg, ${color.beer} 0%, color-mix(in srgb, ${color.beer} 45%, var(--surface)) 38%, var(--surface) 66%)` } : undefined}
    >
      <div className="relative aspect-square overflow-hidden rounded-[0.9rem] bg-black">
        <Image
          src={beer.image_url}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1280px) 300px, (min-width: 768px) 33vw, 80vw"
          className="object-cover transition duration-700 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-accent px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-on-accent"
          style={color ? { background: color.beer, color: color.ink } : undefined}
        >
          {beer.style}
        </span>
        {!beer.on_tap && (
          <span className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-cream">
            Бутилка
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-4">
        <h3 className="heading text-xl">
          <Link href={`/beers/${beer.slug}`} className="after:absolute after:inset-0 after:rounded-[var(--radius-card)]">
            {beer.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted">{beer.brewery?.name}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div className="flex gap-1.5">
            <Tag aria-label={`Алкохол ${formatAbv(beer.abv)}`}>{formatAbv(beer.abv)}</Tag>
            <Tag aria-label={`Горчивина ${beer.ibu} IBU`}>IBU {beer.ibu}</Tag>
          </div>
          <p className="font-display text-xl font-bold text-accent-text">{formatPrice(beer.price_eur)}</p>
        </div>
      </div>
    </article>
  );
}

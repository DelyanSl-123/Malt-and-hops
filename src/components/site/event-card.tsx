import Image from "next/image";
import Link from "next/link";
import { Clock } from "lucide-react";
import { sofiaParts } from "@/lib/format";
import type { BarEvent } from "@/lib/types";

export function DateBadge({ iso, size = "md" }: { iso: string; size?: "md" | "lg" }) {
  const p = sofiaParts(iso);
  return (
    <span
      className={
        size === "lg"
          ? "flex flex-col items-center rounded-xl bg-accent px-3.5 pb-1.5 pt-2 leading-none text-on-accent"
          : "flex flex-col items-center rounded-lg bg-accent px-2.5 pb-1 pt-1.5 leading-none text-on-accent"
      }
    >
      <span className={size === "lg" ? "font-display text-4xl font-black" : "font-display text-2xl font-black"}>{p.day}</span>
      <span className="mt-1 text-[10px] font-extrabold tracking-[0.1em]">{p.monthShort}</span>
    </span>
  );
}

export function EventMeta({ event }: { event: BarEvent }) {
  const p = sofiaParts(event.starts_at);
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <Clock className="size-4 text-accent" aria-hidden />
      <span>
        <time dateTime={event.starts_at}>{p.time}</time> · {event.price_note}
      </span>
    </p>
  );
}

export function EventCard({ event }: { event: BarEvent }) {
  return (
    <article className="group">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[var(--radius-card)] bg-surface">
        <Image
          src={event.image_url}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, 90vw"
          className="object-cover transition duration-700 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3">
          <DateBadge iso={event.starts_at} />
        </div>
      </div>
      <h3 className="heading mt-4 text-2xl">
        <Link href={`/events#${event.slug}`} className="hover:text-accent-text">
          {event.title}
        </Link>
      </h3>
      <div className="mt-2">
        <EventMeta event={event} />
      </div>
    </article>
  );
}

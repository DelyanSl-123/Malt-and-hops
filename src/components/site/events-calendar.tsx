"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clock } from "lucide-react";
import { sofiaParts } from "@/lib/format";
import type { BarEvent } from "@/lib/types";
import { addDays, sofiaToday } from "@/lib/validation";
import { buttonClass } from "../ui/button";
import { cn } from "../ui/cn";
import { TONES } from "./wave";
import { DateBadge, EventMeta } from "./event-card";

const MONTHS = ["Януари", "Февруари", "Март", "Април", "Май", "Юни", "Юли", "Август", "Септември", "Октомври", "Ноември", "Декември"];
const WEEKDAYS = ["НД", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];
const STRIP_DAYS = 14;

const noop = () => () => {};
const useToday = () => useSyncExternalStore(noop, () => sofiaToday(), () => null);

export function EventsCalendar({ events }: { events: BarEvent[] }) {
  const today = useToday();
  const byDay = useMemo(() => {
    const map = new Map<string, BarEvent[]>();
    for (const e of events) {
      const key = sofiaParts(e.starts_at).dateKey;
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return map;
  }, [events]);

  const months = useMemo(() => {
    const seen = new Map<string, { key: string; label: string; firstDay: string }>();
    for (const e of events) {
      const p = sofiaParts(e.starts_at);
      const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
      if (!seen.has(key)) seen.set(key, { key, label: MONTHS[p.month - 1], firstDay: p.dateKey });
    }
    return [...seen.values()].slice(0, 4);
  }, [events]);

  const firstDay = events[0] ? sofiaParts(events[0].starts_at).dateKey : (today ?? "2026-01-01");
  const [stripStart, setStripStart] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const start = stripStart ?? (today && today <= firstDay ? today : firstDay);
  const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(start, i));
  const activeMonth = start.slice(0, 7);

  const featured = (selected ? byDay.get(selected)?.[0] : undefined) ?? events[0];
  const rest = events.filter((e) => e.id !== featured?.id);

  if (!events.length) {
    return (
      <div className="mt-10 rounded-[var(--radius-panel)] bg-surface p-10 text-center">
        <p className="heading text-2xl">Скоро обявяваме нови събития.</p>
        <p className="mt-2 text-muted">Следи ни в Instagram, за да научиш пръв.</p>
      </div>
    );
  }

  return (
    <div ref={root} className="scroll-mt-24">
      {months.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2 md:justify-end" role="group" aria-label="Месец">
          {months.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={activeMonth === m.key}
              onClick={() => {
                setStripStart(today && m.firstDay.slice(0, 7) === today.slice(0, 7) && today < m.firstDay ? today : m.firstDay);
                setSelected(m.firstDay);
              }}
              className={cn(
                "h-9 rounded-full px-4 text-[11px] font-extrabold uppercase tracking-[0.1em] transition",
                activeMonth === m.key ? "bg-accent text-on-accent" : "bg-surface text-fg hover:bg-surface-2",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <div className="relative -mx-5 overflow-x-auto overflow-y-hidden px-5 pb-2 md:mx-0 md:px-0">
        <ol className="grid min-w-[880px] gap-2 md:min-w-0" style={{ gridTemplateColumns: `repeat(${STRIP_DAYS}, minmax(0, 1fr))` }}>
          {days.map((d) => {
            const date = new Date(`${d}T12:00:00Z`);
            const has = byDay.has(d);
            const isSelected = (selected ?? (featured ? sofiaParts(featured.starts_at).dateKey : null)) === d;
            return (
              <li key={d}>
                <button
                  type="button"
                  disabled={!has}
                  onClick={() => setSelected(d)}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex h-[78px] w-full flex-col items-center justify-center rounded-2xl transition",
                    isSelected ? "bg-accent text-on-accent" : "bg-surface text-fg",
                    has && !isSelected && "hover:bg-surface-2",
                    !has && "cursor-default text-fg/50",
                  )}
                >
                  <span className="text-[11px] font-extrabold tracking-[0.1em]">{WEEKDAYS[date.getUTCDay()]}</span>
                  <span className="font-display text-xl font-black">{date.getUTCDate()}</span>
                  <span className={cn("mt-0.5 size-1.5 rounded-full", has ? (isSelected ? "bg-on-accent" : "bg-accent") : "bg-transparent")} aria-hidden />
                  {/* The accessible name starts with the visible text ("НД 20"), as WCAG 2.5.3 asks. */}
                  <span className="sr-only">
                    {` ${MONTHS[date.getUTCMonth()]}${has ? `: ${byDay.get(d)!.map((e) => e.title).join(", ")}` : ", няма събития"}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <AnimatePresence mode="wait">
        {featured && (
          <motion.article
            key={featured.id}
            id={featured.slug}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            className="mt-10 grid scroll-mt-28 overflow-hidden rounded-[var(--radius-panel)] bg-surface md:grid-cols-2"
          >
            <div className="relative min-h-[300px] md:min-h-[460px]">
              <Image src={featured.image_url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
            <div className="flex flex-col justify-center p-7 md:p-12">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-accent px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-on-accent">
                  {sofiaParts(featured.starts_at).weekday} · {sofiaParts(featured.starts_at).day} {sofiaParts(featured.starts_at).monthShort}
                </span>
                {featured.seats_left != null && (
                  <span className="flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em]">
                    <span className="size-2 rounded-full bg-fg" /> Остават {featured.seats_left} места
                  </span>
                )}
              </div>
              <h2 className="display-l mt-6">{featured.title}</h2>
              <p className="mt-5 flex items-center gap-2 text-lg text-muted">
                <Clock className="size-5 text-accent" aria-hidden />
                <time dateTime={featured.starts_at}>{sofiaParts(featured.starts_at).time}</time> · {featured.price_note}
              </p>
              <p className="mt-4 max-w-lg leading-relaxed text-muted">{featured.description}</p>
              <Link href={`/reservations?event=${featured.id}`} className={buttonClass("primary", "md", "mt-8 self-start")}>
                Запази място →
              </Link>
            </div>
          </motion.article>
        )}
      </AnimatePresence>

      {rest.length > 0 && (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {rest.map((e, i) => (
            <li key={e.id} id={e.slug} className="scroll-mt-28">
              <button type="button" onClick={() => { setSelected(sofiaParts(e.starts_at).dateKey); root.current?.scrollIntoView({ behavior: "smooth" }); }} data-tone={TONES[i % TONES.length]} className="tone-fill group flex h-full w-full flex-col justify-start rounded-[var(--radius-panel)] p-3 pb-6 text-left transition hover:-translate-y-1">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-card)] bg-surface">
                  <Image src={e.image_url} alt="" fill sizes="(min-width: 1024px) 33vw, 90vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute left-3 top-3">
                    <DateBadge iso={e.starts_at} size="lg" />
                  </div>
                </div>
                <h3 className="heading mt-5 px-3 text-2xl">{e.title}</h3>
                <div className="mt-2 px-3">
                  <EventMeta event={e} />
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

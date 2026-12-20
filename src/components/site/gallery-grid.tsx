"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import type { GalleryCategory, GalleryItem } from "@/lib/types";
import { Chip } from "../ui/chip";
import { Button } from "../ui/button";
import { withBasePath } from "@/lib/base-path";

type Filter = "all" | "video" | GalleryCategory;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Всички" },
  { key: "video", label: "Видео" },
  { key: "events", label: "Събития" },
  { key: "bar", label: "Бар" },
  { key: "beers", label: "Бири" },
];
const HEIGHTS = [380, 300, 440, 260, 280, 380, 260, 420, 300, 320];
const PAGE = 12;

function isRealVideo(item: GalleryItem) {
  return item.kind === "video" && /\.(mp4|webm|mov)(\?|$)/i.test(item.url);
}

export function GalleryGrid({ items }: { items: GalleryItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [visible, setVisible] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);

  const list = useMemo(
    () => items.filter((i) => filter === "all" || (filter === "video" ? i.kind === "video" : i.category === filter)),
    [items, filter],
  );
  const [hero, ...rest] = list;

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((o) => (o === null ? o : (o + d + list.length) % list.length)), [list.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, step]);

  const tile = (item: GalleryItem, index: number, className: string, sizes: string, height?: number) => (
    <button
      type="button"
      onClick={() => setOpen(index)}
      className={`group relative block w-full overflow-hidden rounded-[var(--radius-card)] bg-surface ${className}`}
      style={height ? { aspectRatio: `320 / ${height}` } : undefined}
      aria-label={`${item.kind === "video" ? "Пусни видео" : "Отвори снимка"}: ${item.alt}`}
    >
      <Image src={item.poster_url ?? item.url} alt={item.alt} fill sizes={sizes} className="object-cover transition duration-700 group-hover:scale-105" />
      {item.kind === "video" && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-accent/90 text-on-accent transition group-hover:scale-110">
            <Play className="size-6 fill-current" aria-hidden />
          </span>
        </span>
      )}
    </button>
  );

  const current = open !== null ? list[open] : null;

  return (
    <>
      <div className="mb-8 flex flex-wrap gap-2 md:justify-end" role="group" aria-label="Категория">
        {FILTERS.map((f) => (
          <Chip key={f.key} active={filter === f.key} onClick={() => { setFilter(f.key); setVisible(PAGE); }}>
            {f.label}
          </Chip>
        ))}
      </div>

      {!hero ? (
        <p className="rounded-[var(--radius-panel)] bg-surface p-10 text-center text-muted">Тук още няма нищо – скоро!</p>
      ) : (
        <>
          {tile(hero, 0, "aspect-[4/3] md:aspect-[1328/560]", "100vw")}
          <div className="mt-4 columns-2 gap-4 md:columns-3 lg:columns-4">
            {rest.slice(0, visible).map((item, i) => (
              <div key={item.id} className="mb-4 break-inside-avoid">
                {tile(item, i + 1, "", "(min-width: 1024px) 25vw, 50vw", HEIGHTS[i % HEIGHTS.length])}
              </div>
            ))}
          </div>
          {visible < rest.length && (
            <div className="mt-10 text-center">
              <Button variant="outline" onClick={() => setVisible((v) => v + PAGE)}>
                Покажи още
              </Button>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {current && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={current.alt}
            className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          >
            <div className="relative h-[80dvh] w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
              {isRealVideo(current) ? (
                <video src={withBasePath(current.url)} poster={withBasePath(current.poster_url)} controls autoPlay playsInline className="size-full rounded-2xl object-contain" />
              ) : (
                <Image src={current.poster_url ?? current.url} alt={current.alt} fill sizes="100vw" className="rounded-2xl object-contain" />
              )}
              <p className="absolute inset-x-0 -bottom-10 text-center text-sm text-cream/80">{current.alt}</p>
            </div>
            <button type="button" onClick={close} aria-label="Затвори" className="absolute right-4 top-4 grid size-12 place-items-center rounded-full bg-white/10 text-cream hover:bg-white/20">
              <X className="size-6" aria-hidden />
            </button>
            {list.length > 1 && (
              <>
                <button type="button" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label="Предишна" className="absolute left-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-cream hover:bg-white/20">
                  <ChevronLeft className="size-6" aria-hidden />
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Следваща" className="absolute right-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-cream hover:bg-white/20">
                  <ChevronRight className="size-6" aria-hidden />
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

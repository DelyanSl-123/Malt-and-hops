"use client";

import { useMemo, useState, useEffect, useId } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  ABV_RANGE,
  IBU_RANGE,
  defaultFilters,
  distinct,
  filterBeers,
  filtersToParams,
  paramsToFilters,
  type BeerFilters,
  type SortKey,
} from "@/lib/beer-filter";
import { beersLabel } from "@/lib/format";
import type { BeerWithBrewery, Brewery } from "@/lib/types";
import { beerStyleColor } from "@/lib/beer-style";
import { BeerCard } from "./beer-card";
import { BeerGlass } from "./beer-glass";
import { Chip } from "../ui/chip";
import { Button } from "../ui/button";
import { cn } from "../ui/cn";

const PAGE = 9;

const SORT_LABELS: Record<SortKey, string> = {
  popular: "Популярни",
  "price-asc": "Цена ↑",
  "price-desc": "Цена ↓",
  "abv-asc": "Алкохол ↑",
  "abv-desc": "Алкохол ↓",
  name: "Име А–Я",
};

function RangeSlider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  format,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: [number, number];
  onChange: (v: [number, number]) => void;
  format: (n: number) => string;
}) {
  const id = useId();
  const pct = (n: number) => ((n - min) / (max - min)) * 100;
  return (
    <fieldset>
      <legend className="flex w-full justify-between text-[11px] font-extrabold uppercase tracking-[0.1em]">
        <span className="text-muted">{label}</span>
        <span className="text-accent-text" aria-live="polite">
          {format(value[0])} – {format(value[1])}
        </span>
      </legend>
      <div className="relative mt-3 h-6">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-surface-2" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-accent"
          style={{ left: `${pct(value[0])}%`, right: `${100 - pct(value[1])}%` }}
        />
        {[0, 1].map((i) => (
          <input
            key={i}
            id={`${id}-${i}`}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value[i]}
            aria-label={`${label} ${i === 0 ? "от" : "до"}`}
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange(i === 0 ? [Math.min(n, value[1]), value[1]] : [value[0], Math.max(n, value[0])]);
            }}
            className="range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent"
          />
        ))}
      </div>
    </fieldset>
  );
}

export function BeerCatalog({ beers, breweries }: { beers: BeerWithBrewery[]; breweries: Brewery[] }) {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<BeerFilters>(() => paramsToFilters(new URLSearchParams(searchParams.toString())));
  const [visible, setVisible] = useState(PAGE);
  const [panelOpen, setPanelOpen] = useState(false);

  const styles = useMemo(() => distinct(beers.map((b) => b.style)), [beers]);
  const flavors = useMemo(() => distinct(beers.flatMap((b) => b.flavors)).slice(0, 14), [beers]);
  const results = useMemo(() => filterBeers(beers, filters), [beers, filters]);

  // Keep the URL in sync without a server round trip, so filtered views can be shared.
  useEffect(() => {
    const qs = filtersToParams(filters).toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(window.history.state, "", url);
  }, [filters]);

  const update = (patch: Partial<BeerFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setVisible(PAGE);
  };
  const toggle = (key: "styles" | "breweries" | "flavors", value: string) =>
    update({ [key]: filters[key].includes(value) ? filters[key].filter((v) => v !== value) : [...filters[key], value] });

  const activeCount =
    filters.styles.length +
    filters.breweries.length +
    filters.flavors.length +
    (filters.onTapOnly ? 1 : 0) +
    (filters.abv[0] !== ABV_RANGE[0] || filters.abv[1] !== ABV_RANGE[1] ? 1 : 0) +
    (filters.ibu[0] !== IBU_RANGE[0] || filters.ibu[1] !== IBU_RANGE[1] ? 1 : 0);

  const panel = (
    <div className="space-y-7">
      <fieldset>
        <legend className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Стил</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip active={filters.styles.length === 0} onClick={() => update({ styles: [] })}>
            Всички
          </Chip>
          {styles.map((s) => (
            <Chip key={s} active={filters.styles.includes(s)} onClick={() => toggle("styles", s)}>
              {s}
            </Chip>
          ))}
        </div>
      </fieldset>

      <RangeSlider label="ABV" min={ABV_RANGE[0]} max={ABV_RANGE[1]} step={0.5} value={filters.abv} onChange={(abv) => update({ abv })} format={(n) => `${n}%`} />
      <RangeSlider label="IBU" min={IBU_RANGE[0]} max={IBU_RANGE[1]} step={5} value={filters.ibu} onChange={(ibu) => update({ ibu })} format={(n) => String(n)} />

      <fieldset>
        <legend className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Пивоварна</legend>
        <ul className="mt-3 space-y-2.5">
          {breweries.map((b) => (
            <li key={b.id}>
              <label className="flex cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  checked={filters.breweries.includes(b.id)}
                  onChange={() => toggle("breweries", b.id)}
                  className="size-5 cursor-pointer rounded-md accent-[var(--accent)]"
                />
                {b.name}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Вкус</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {flavors.map((fl) => (
            <Chip key={fl} active={filters.flavors.includes(fl)} onClick={() => toggle("flavors", fl)} className="normal-case tracking-normal text-xs">
              {fl}
            </Chip>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-center justify-between gap-3 text-[15px] font-bold">
        Само на кран
        <input
          type="checkbox"
          role="switch"
          checked={filters.onTapOnly}
          onChange={(e) => update({ onTapOnly: e.target.checked })}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="relative h-7 w-12 rounded-full bg-surface-2 transition after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-fg after:transition peer-checked:bg-accent peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent"
        />
      </label>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={() => update({ ...defaultFilters, query: filters.query, sort: filters.sort })}
          className="text-sm font-bold text-accent-text underline underline-offset-4"
        >
          Изчисти филтрите
        </button>
      )}
    </div>
  );

  return (
    <div>
      <section aria-labelledby="glasses-title" className="mb-10">
        <h2 id="glasses-title" className="heading text-2xl md:text-3xl">
          Какво ти се пие?
        </h2>
        <ul className="relative -mx-5 mt-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto overflow-y-hidden px-5 py-1 md:mx-0 md:grid md:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] md:overflow-visible md:px-0">
          {styles.map((s) => {
            const active = filters.styles.includes(s);
            const n = beers.filter((b) => b.style === s).length;
            return (
              <li key={s} className="w-32 shrink-0 snap-start md:w-auto">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle("styles", s)}
                  className={cn(
                    "group flex w-full flex-col items-center rounded-[var(--radius-card)] px-3 pb-4 pt-5 transition",
                    active ? "bg-accent text-on-accent" : "bg-surface text-fg hover:bg-surface-2",
                  )}
                >
                  <BeerGlass color={beerStyleColor(s).beer} className="transition duration-300 group-hover:-rotate-6 group-hover:scale-105" />
                  <span className="heading mt-3 text-sm">{s}</span>
                  <span className={cn("text-xs font-bold", !active && "text-muted")}>{beersLabel(n)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1 lg:ml-auto lg:max-w-md">
          <span className="sr-only">Търси бира</span>
          <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder="Стил, вкус, пивоварна…"
            className="h-14 w-full rounded-full bg-surface pl-14 pr-5 text-base text-fg outline-none ring-accent placeholder:text-muted focus:ring-2"
          />
        </label>
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="flex h-14 items-center justify-center gap-2 rounded-full bg-surface px-6 text-sm font-extrabold uppercase tracking-[0.08em] lg:hidden"
          aria-controls="filters-drawer"
          aria-expanded={panelOpen}
        >
          <SlidersHorizontal className="size-5" aria-hidden /> Филтри{activeCount > 0 && ` (${activeCount})`}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-10">
        <aside className="hidden self-start rounded-[var(--radius-panel)] bg-surface p-6 lg:sticky lg:top-28 lg:block" aria-label="Филтри">
          <p className="heading mb-6 flex items-center gap-2 text-xl">
            <SlidersHorizontal className="size-5 text-accent" aria-hidden /> Филтри
          </p>
          {panel}
        </aside>

        <AnimatePresence>
          {panelOpen && (
            <motion.div
              className="fixed inset-0 z-50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <button type="button" aria-label="Затвори филтрите" className="absolute inset-0 bg-black/60" onClick={() => setPanelOpen(false)} />
              <motion.div
                id="filters-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Филтри"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[2rem] bg-surface p-6 pb-8"
              >
                <div className="mb-6 flex items-center justify-between">
                  <p className="heading text-xl">Филтри</p>
                  <button type="button" onClick={() => setPanelOpen(false)} className="grid size-10 place-items-center rounded-full bg-surface-2" aria-label="Затвори">
                    <X className="size-5" aria-hidden />
                  </button>
                </div>
                {panel}
                <Button className="mt-8 w-full" onClick={() => setPanelOpen(false)}>
                  Покажи {results.length} {results.length === 1 ? "бира" : "бири"}
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div>
          <div className="mb-5 flex items-center justify-between gap-4">
            <p className="text-sm text-muted" aria-live="polite" data-testid="results-count">
              Показани {Math.min(visible, results.length)} от {results.length}
            </p>
            <label className="flex items-center gap-2">
              <span className="sr-only">Сортирай</span>
              <select
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value as SortKey })}
                className="h-10 cursor-pointer rounded-full bg-surface-2 px-4 text-[11px] font-extrabold uppercase tracking-[0.1em] text-fg outline-none focus:ring-2 focus:ring-accent"
              >
                {Object.entries(SORT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    Сортирай: {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {results.length === 0 ? (
            <div className="rounded-[var(--radius-panel)] bg-surface p-10 text-center">
              <p className="heading text-2xl">Няма такава бира… засега.</p>
              <p className="mt-2 text-muted">Опитай с по-малко филтри или питай бармана – винаги има изненада.</p>
              <Button variant="outline" className="mt-6" onClick={() => update(defaultFilters)}>
                Покажи всички
              </Button>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-5">
              {results.slice(0, visible).map((beer, i) => (
                <motion.li
                  key={beer.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(i % PAGE, 6) * 0.03 }}
                >
                  <BeerCard beer={beer} priority={i < 3} colorful />
                </motion.li>
              ))}
            </ul>
          )}

          {visible < results.length && (
            <Button variant="outline" className={cn("mt-8")} onClick={() => setVisible((v) => v + PAGE)}>
              Зареди още
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

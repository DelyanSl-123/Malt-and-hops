import type { BeerWithBrewery } from "./types";

export type SortKey = "popular" | "price-asc" | "price-desc" | "abv-asc" | "abv-desc" | "name";

export type BeerFilters = {
  query: string;
  styles: string[];
  breweries: string[];
  flavors: string[];
  abv: [number, number];
  ibu: [number, number];
  onTapOnly: boolean;
  sort: SortKey;
};

export const ABV_RANGE: [number, number] = [0, 12];
export const IBU_RANGE: [number, number] = [0, 100];

export const defaultFilters: BeerFilters = {
  query: "",
  styles: [],
  breweries: [],
  flavors: [],
  abv: ABV_RANGE,
  ibu: IBU_RANGE,
  onTapOnly: false,
  sort: "popular",
};

/** Case- and accent-insensitive text for search. */
export function normalize(text: string): string {
  return text.toLocaleLowerCase("bg").normalize("NFKD").replace(/\p{M}/gu, "").trim();
}

export function matchesQuery(beer: BeerWithBrewery, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const haystack = normalize(
    [beer.name, beer.style, beer.brewery?.name ?? "", beer.brewery?.city ?? "", beer.description, ...beer.flavors].join(" "),
  );
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

export function filterBeers(beers: BeerWithBrewery[], f: BeerFilters): BeerWithBrewery[] {
  const result = beers.filter(
    (b) =>
      matchesQuery(b, f.query) &&
      (f.styles.length === 0 || f.styles.includes(b.style)) &&
      (f.breweries.length === 0 || f.breweries.includes(b.brewery_id)) &&
      (f.flavors.length === 0 || f.flavors.some((fl) => b.flavors.includes(fl))) &&
      b.abv >= f.abv[0] &&
      b.abv <= f.abv[1] &&
      b.ibu >= f.ibu[0] &&
      b.ibu <= f.ibu[1] &&
      (!f.onTapOnly || b.on_tap),
  );
  return sortBeers(result, f.sort);
}

export function sortBeers(beers: BeerWithBrewery[], sort: SortKey): BeerWithBrewery[] {
  const list = [...beers];
  const collator = new Intl.Collator("bg");
  switch (sort) {
    case "price-asc":
      return list.sort((a, b) => a.price_eur - b.price_eur);
    case "price-desc":
      return list.sort((a, b) => b.price_eur - a.price_eur);
    case "abv-asc":
      return list.sort((a, b) => a.abv - b.abv);
    case "abv-desc":
      return list.sort((a, b) => b.abv - a.abv);
    case "name":
      return list.sort((a, b) => collator.compare(a.name, b.name));
    default:
      return list.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.on_tap) - Number(a.on_tap) || a.sort - b.sort);
  }
}

/** Distinct values in first-seen order, for filter chips. */
export function distinct<T>(values: T[]): T[] {
  return [...new Set(values)];
}

/** Filters <-> URL search params, so a filtered menu can be shared and survives reload. */
export function filtersToParams(f: BeerFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query) p.set("q", f.query);
  if (f.styles.length) p.set("style", f.styles.join(","));
  if (f.breweries.length) p.set("brewery", f.breweries.join(","));
  if (f.flavors.length) p.set("flavor", f.flavors.join(","));
  if (f.abv[0] !== ABV_RANGE[0] || f.abv[1] !== ABV_RANGE[1]) p.set("abv", f.abv.join("-"));
  if (f.ibu[0] !== IBU_RANGE[0] || f.ibu[1] !== IBU_RANGE[1]) p.set("ibu", f.ibu.join("-"));
  if (f.onTapOnly) p.set("tap", "1");
  if (f.sort !== "popular") p.set("sort", f.sort);
  return p;
}

function parseRange(value: string | null, fallback: [number, number]): [number, number] {
  if (!value) return fallback;
  const [a, b] = value.split("-").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return fallback;
  const lo = Math.max(fallback[0], Math.min(a, b));
  const hi = Math.min(fallback[1], Math.max(a, b));
  return [lo, hi];
}

const SORTS: SortKey[] = ["popular", "price-asc", "price-desc", "abv-asc", "abv-desc", "name"];

export function paramsToFilters(p: URLSearchParams): BeerFilters {
  const list = (key: string) => (p.get(key) ? p.get(key)!.split(",").filter(Boolean) : []);
  const sort = p.get("sort") as SortKey | null;
  return {
    query: p.get("q") ?? "",
    styles: list("style"),
    breweries: list("brewery"),
    flavors: list("flavor"),
    abv: parseRange(p.get("abv"), ABV_RANGE),
    ibu: parseRange(p.get("ibu"), IBU_RANGE),
    onTapOnly: p.get("tap") === "1",
    sort: sort && SORTS.includes(sort) ? sort : "popular",
  };
}

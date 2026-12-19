import { describe, expect, it } from "vitest";
import { defaultFilters, filterBeers, filtersToParams, matchesQuery, paramsToFilters, type BeerFilters } from "@/lib/beer-filter";
import { seedBeers, seedBreweries } from "@/lib/seed";
import type { BeerWithBrewery } from "@/lib/types";

const beers: BeerWithBrewery[] = seedBeers.map((b) => ({ ...b, brewery: seedBreweries.find((br) => br.id === b.brewery_id) ?? null }));
const f = (patch: Partial<BeerFilters>): BeerFilters => ({ ...defaultFilters, ...patch });

describe("filterBeers", () => {
  it("returns every beer with default filters", () => {
    expect(filterBeers(beers, defaultFilters)).toHaveLength(beers.length);
  });

  it("filters by style", () => {
    const result = filterBeers(beers, f({ styles: ["IPA"] }));
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((b) => b.style === "IPA")).toBe(true);
  });

  it("filters by brewery", () => {
    const result = filterBeers(beers, f({ breweries: ["b-rila"] }));
    expect(result.every((b) => b.brewery_id === "b-rila")).toBe(true);
  });

  it("keeps ABV and IBU inside the chosen range (bounds included)", () => {
    const result = filterBeers(beers, f({ abv: [5, 6.5], ibu: [20, 45] }));
    expect(result.every((b) => b.abv >= 5 && b.abv <= 6.5 && b.ibu >= 20 && b.ibu <= 45)).toBe(true);
    expect(result.some((b) => b.slug === "hmelna-burya")).toBe(true);
  });

  it("shows only beers on tap when asked", () => {
    expect(filterBeers(beers, f({ onTapOnly: true })).every((b) => b.on_tap)).toBe(true);
  });

  it("returns nothing for an impossible combination", () => {
    expect(filterBeers(beers, f({ abv: [11.9, 12], styles: ["Пилзнер"] }))).toEqual([]);
  });

  it("sorts by price both ways", () => {
    const asc = filterBeers(beers, f({ sort: "price-asc" })).map((b) => b.price_eur);
    const desc = filterBeers(beers, f({ sort: "price-desc" })).map((b) => b.price_eur);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    expect(desc).toEqual([...asc].reverse());
  });
});

describe("matchesQuery", () => {
  const beer = beers.find((b) => b.slug === "hmelna-burya")!;
  it("ignores case and matches flavors and brewery", () => {
    expect(matchesQuery(beer, "ХМЕЛНА")).toBe(true);
    expect(matchesQuery(beer, "цитрус")).toBe(true);
    expect(matchesQuery(beer, beer.brewery!.name)).toBe(true);
  });
  it("needs every word to match", () => {
    expect(matchesQuery(beer, "хмелна шоколад")).toBe(false);
  });
  it("matches everything for an empty query", () => {
    expect(matchesQuery(beer, "   ")).toBe(true);
  });
});

describe("URL params", () => {
  it("round-trips filters", () => {
    const filters = f({ query: "ipa", styles: ["IPA", "Стаут"], abv: [4, 8], onTapOnly: true, sort: "name" });
    expect(paramsToFilters(filtersToParams(filters))).toEqual(filters);
  });
  it("leaves defaults out of the URL", () => {
    expect(filtersToParams(defaultFilters).toString()).toBe("");
  });
  it("clamps and repairs bad ranges and sorts", () => {
    const parsed = paramsToFilters(new URLSearchParams("abv=50-3&ibu=abc&sort=hack"));
    expect(parsed.abv).toEqual([3, 12]);
    expect(parsed.ibu).toEqual([0, 100]);
    expect(parsed.sort).toBe("popular");
  });
});

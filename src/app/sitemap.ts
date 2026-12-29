import type { MetadataRoute } from "next";
import { getBeers, getBreweries } from "@/lib/data";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [beers, breweries] = await Promise.all([getBeers(), getBreweries()]);
  const pages = ["", "/beers", "/breweries", "/events", "/kegs", "/gallery", "/about", "/reservations", "/contact", "/terms", "/privacy", "/cookies"];
  return [
    ...pages.map((p) => ({ url: `${siteUrl}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...beers.map((b) => ({ url: `${siteUrl}/beers/${b.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...breweries.map((b) => ({ url: `${siteUrl}/breweries/${b.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}

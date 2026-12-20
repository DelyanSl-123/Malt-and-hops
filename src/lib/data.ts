import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicClient } from "./supabase/public";
import { demoStore } from "./demo-store";
import { seedSettings } from "./seed";
import type {
  BarEvent,
  Beer,
  BeerWithBrewery,
  Brewery,
  GalleryItem,
  InstagramPost,
  KegPackage,
  Review,
  Settings,
} from "./types";

/** Cache tags. Admin mutations call updateTag() with these so the site shows changes at once. */
export const TAGS = {
  settings: "settings",
  beers: "beers",
  breweries: "breweries",
  events: "events",
  kegs: "kegs",
  gallery: "gallery",
  instagram: "instagram",
  reviews: "reviews",
} as const;

function logError(scope: string, error: unknown) {
  console.error(`[data] ${scope}:`, error);
}

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.settings);
  const db = publicClient();
  if (!db) return { ...demoStore().settings };
  const { data, error } = await db.from("settings").select("*").eq("id", 1).maybeSingle();
  if (error) logError("settings", error);
  return { ...seedSettings, ...(data ?? {}) };
}

export async function getBreweries(): Promise<Brewery[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.breweries);
  const db = publicClient();
  if (!db) return [...demoStore().breweries].sort((a, b) => a.sort - b.sort);
  const { data, error } = await db.from("breweries").select("*").order("sort").order("name");
  if (error) logError("breweries", error);
  return (data as Brewery[]) ?? [];
}

async function getAllBeers(): Promise<Beer[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.beers);
  const db = publicClient();
  if (!db) return demoStore().beers.filter((b) => b.available).sort((a, b) => a.sort - b.sort);
  const { data, error } = await db.from("beers").select("*").eq("available", true).order("sort").order("name");
  if (error) logError("beers", error);
  return ((data as Beer[]) ?? []).map((b) => ({ ...b, abv: Number(b.abv), price_eur: Number(b.price_eur) }));
}

export async function getBeers(): Promise<BeerWithBrewery[]> {
  const [beers, breweries] = await Promise.all([getAllBeers(), getBreweries()]);
  const byId = new Map(breweries.map((b) => [b.id, b]));
  return beers.map((beer) => {
    const br = byId.get(beer.brewery_id);
    return { ...beer, brewery: br ? { id: br.id, slug: br.slug, name: br.name, city: br.city } : null };
  });
}

export async function getBeer(slug: string): Promise<BeerWithBrewery | null> {
  const beers = await getBeers();
  return beers.find((b) => b.slug === slug) ?? null;
}

export async function getFeaturedBeers(limit = 4): Promise<BeerWithBrewery[]> {
  const beers = await getBeers();
  const featured = beers.filter((b) => b.featured && b.on_tap);
  const rest = beers.filter((b) => !b.featured && b.on_tap);
  return [...featured, ...rest].slice(0, limit);
}

export async function getBrewery(slug: string): Promise<{ brewery: Brewery; beers: BeerWithBrewery[] } | null> {
  const [breweries, beers] = await Promise.all([getBreweries(), getBeers()]);
  const brewery = breweries.find((b) => b.slug === slug);
  if (!brewery) return null;
  return { brewery, beers: beers.filter((b) => b.brewery_id === brewery.id) };
}

/** Published events that have not finished yet, soonest first. */
export async function getUpcomingEvents(): Promise<BarEvent[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.events);
  const now = new Date();
  const db = publicClient();
  if (!db) {
    const since = now.getTime() - 6 * 3600 * 1000;
    return demoStore()
      .events.filter((e) => e.published && new Date(e.starts_at).getTime() >= since)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }
  const since = new Date(now.getTime() - 6 * 3600 * 1000).toISOString();
  const { data, error } = await db
    .from("events")
    .select("*")
    .eq("published", true)
    .gte("starts_at", since)
    .order("starts_at")
    .limit(60);
  if (error) logError("events", error);
  return (data as BarEvent[]) ?? [];
}

export async function getKegPackages(): Promise<KegPackage[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.kegs);
  const db = publicClient();
  if (!db) return demoStore().kegPackages.filter((k) => k.active).sort((a, b) => a.sort - b.sort);
  const { data, error } = await db.from("keg_packages").select("*").eq("active", true).order("sort");
  if (error) logError("keg_packages", error);
  return ((data as KegPackage[]) ?? []).map((k) => ({
    ...k,
    price_eur: Number(k.price_eur),
    deposit_eur: Number(k.deposit_eur),
  }));
}

export async function getGallery(): Promise<GalleryItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.gallery);
  const db = publicClient();
  if (!db) return demoStore().gallery.filter((g) => g.published).sort((a, b) => a.sort - b.sort);
  const { data, error } = await db.from("gallery_items").select("*").eq("published", true).order("sort");
  if (error) logError("gallery", error);
  return (data as GalleryItem[]) ?? [];
}

/** Published guest reviews in the order staff set, newest first within the same order. */
export async function getReviews(): Promise<Review[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.reviews);
  const db = publicClient();
  const byOrder = (a: Review, b: Review) => a.sort - b.sort || (b.review_date ?? "").localeCompare(a.review_date ?? "");
  if (!db) return demoStore().reviews.filter((r) => r.published).sort(byOrder);
  const { data, error } = await db.from("reviews").select("*").eq("published", true).order("sort").order("review_date", { ascending: false }).limit(60);
  if (error) logError("reviews", error);
  return ((data as Review[]) ?? []).map((r) => ({ ...r, tags: r.tags ?? [] }));
}

/**
 * Latest posts from the bar's Instagram (Instagram API with Instagram Login).
 * Needs INSTAGRAM_ACCESS_TOKEN; without it the feed falls back to the gallery photos.
 */
export async function getInstagramPosts(limit = 6): Promise<InstagramPost[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.instagram);
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (token) {
    try {
      const url = new URL("https://graph.instagram.com/me/media");
      url.searchParams.set("fields", "id,caption,media_type,media_url,thumbnail_url,permalink");
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("access_token", token);
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { id: string; caption?: string; media_type: string; media_url: string; thumbnail_url?: string; permalink: string }[];
        };
        const posts = (json.data ?? []).map((p) => ({
          id: p.id,
          image: p.media_type === "VIDEO" ? (p.thumbnail_url ?? p.media_url) : p.media_url,
          permalink: p.permalink,
          caption: p.caption ?? "",
          isVideo: p.media_type === "VIDEO",
        }));
        if (posts.length) return posts.slice(0, limit);
      } else {
        logError("instagram", `${res.status} ${res.statusText}`);
      }
    } catch (error) {
      logError("instagram", error);
    }
  }
  const [settings, gallery] = await Promise.all([getSettings(), getGallery()]);
  const profile = `https://www.instagram.com/${settings.instagram}/`;
  const seen = new Set<string>();
  return gallery
    .filter((g) => g.kind === "photo" && !seen.has(g.url) && seen.add(g.url))
    .slice(0, limit)
    .map((g) => ({ id: g.id, image: g.url, permalink: profile, caption: g.alt, isVideo: false }));
}

/** Year for the footer, evaluated when the cache entry is built. */
export async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

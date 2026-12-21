import "server-only";
import type { Role } from "./roles";
import {
  seedBeers,
  seedBreweries,
  seedEvents,
  seedGallery,
  seedKegPackages,
  seedKegRequests,
  seedMessages,
  seedReservations,
  seedReviews,
  seedSettings,
} from "./seed";
import type {
  BarEvent,
  Beer,
  Brewery,
  ContactMessage,
  GalleryItem,
  KegPackage,
  KegRequest,
  Reservation,
  Review,
  Settings,
} from "./types";

export type DemoUser = {
  id: string;
  email: string;
  password: string;
  full_name: string;
  phone: string;
  role: Role;
  created_at: string;
  /** Two-factor sign-in (demo mode only; Supabase Auth keeps these in production). */
  totp_secret?: string | null;
  totp_pending?: string | null;
  totp_last_step?: number | null;
  recovery?: { hash: string; used: boolean }[];
};

export type DemoStore = {
  settings: Settings;
  breweries: Brewery[];
  beers: Beer[];
  events: BarEvent[];
  kegPackages: KegPackage[];
  gallery: GalleryItem[];
  reviews: Review[];
  reservations: (Reservation & { user_id: string | null })[];
  kegRequests: (KegRequest & { user_id: string | null })[];
  messages: ContactMessage[];
  users: DemoUser[];
};

/** Demo accounts for trying the three roles without Supabase. Never used when Supabase is configured. */
export const DEMO_PASSWORD = "demo1234";

function createStore(): DemoStore {
  const now = new Date();
  const created = now.toISOString();
  return {
    settings: structuredClone(seedSettings),
    breweries: structuredClone(seedBreweries),
    beers: structuredClone(seedBeers),
    events: seedEvents(now),
    kegPackages: structuredClone(seedKegPackages),
    gallery: structuredClone(seedGallery),
    reviews: structuredClone(seedReviews),
    reservations: seedReservations(now).map((r, i) => ({ ...r, user_id: i === 0 ? "u-client" : null })),
    kegRequests: seedKegRequests(now).map((k) => ({ ...k, user_id: k.id === "k-1" ? "u-client" : null })),
    messages: structuredClone(seedMessages),
    users: [
      { id: "u-admin", email: "admin@demo.bg", password: DEMO_PASSWORD, full_name: "Админ Демо", phone: "+359 88 000 0001", role: "admin", created_at: created },
      { id: "u-staff", email: "staff@demo.bg", password: DEMO_PASSWORD, full_name: "Служител Демо", phone: "+359 88 000 0002", role: "staff", created_at: created },
      { id: "u-client", email: "client@demo.bg", password: DEMO_PASSWORD, full_name: "Иван Петров", phone: "+359 88 123 4567", role: "client", created_at: created },
    ],
  };
}

const g = globalThis as typeof globalThis & { __maltDemoStore?: DemoStore };

/** In-memory store for demo mode. Lives as long as the server process; survives dev hot reloads. */
export function demoStore(): DemoStore {
  g.__maltDemoStore ??= createStore();
  return g.__maltDemoStore;
}

export function demoId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

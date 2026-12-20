export type Role = "admin" | "staff" | "client";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Админ",
  staff: "Служител",
  client: "Клиент",
};

/** Areas of the admin panel and which roles may use them. Mirrors the RLS policies in supabase/migrations. */
export const AREAS = {
  dashboard: ["admin", "staff"],
  reservations: ["admin", "staff"],
  kegRequests: ["admin", "staff"],
  messages: ["admin", "staff"],
  beers: ["admin", "staff"],
  events: ["admin", "staff"],
  gallery: ["admin", "staff"],
  reviews: ["admin", "staff"],
  breweries: ["admin"],
  kegPackages: ["admin"],
  settings: ["admin"],
  users: ["admin"],
  audit: ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Area = keyof typeof AREAS;

export function can(role: Role | null | undefined, area: Area): boolean {
  return !!role && (AREAS[area] as readonly Role[]).includes(role);
}

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === "admin" || role === "staff";
}

/** Only admins may delete records (staff can change statuses and edit). */
export function canDelete(role: Role | null | undefined): boolean {
  return role === "admin";
}

/**
 * Path prefix of the site, e.g. "/Malt-and-hops" for the GitHub Pages demo, "" everywhere else.
 * next/link and the router add it on their own; plain <video>/<img> sources and
 * next/image in the static demo (custom loader) need it added by hand.
 */
export const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

/** True in the static GitHub Pages demo (no server: no login, admin or server actions). */
export const isStaticDemo = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";

/** Adds the base path to a site-local URL ("/images/x.webp"); leaves absolute URLs alone. */
export function withBasePath(src: string): string;
export function withBasePath(src: string | null | undefined): string | undefined;
export function withBasePath(src: string | null | undefined): string | undefined {
  if (!src) return src ?? undefined;
  if (!basePath || !src.startsWith("/") || src.startsWith("//") || src.startsWith(`${basePath}/`)) return src;
  return `${basePath}${src}`;
}

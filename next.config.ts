import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Browsers ignore HSTS over plain http, so local `next start` is unaffected.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Script and style sources are left open (Next.js inlines its bootstrap scripts);
  // this only blocks framing by other sites, <base> hijacking and plugins.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  // Asks AI vendors not to use text and images for training. Not a standard: the 403 for AI
  // bots in src/proxy.ts and robots.txt do the real work. No "noindex": Google stays.
  { key: "X-Robots-Tag", value: "noai, noimageai" },
];

/**
 * STATIC_EXPORT=1 builds the static GitHub Pages demo (see .github/workflows/pages.yml):
 * plain HTML in out/, served under NEXT_PUBLIC_BASE_PATH. Without it, the normal server build.
 */
const isStaticExport = process.env.STATIC_EXPORT === "1";
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  ...(isStaticExport && {
    output: "export" as const,
    trailingSlash: true,
    ...(basePath && { basePath }),
  }),
  // Static export does not support Cache Components yet; the prepare script strips "use cache".
  cacheComponents: !isStaticExport,
  partialPrefetching: !isStaticExport,
  poweredByHeader: false,
  images: isStaticExport
    ? { loader: "custom", loaderFile: "./src/lib/static/image-loader.ts" }
    : {
        formats: ["image/avif", "image/webp"],
        remotePatterns: [
          { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
          ...(supabaseHost ? [{ protocol: "https" as const, hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : []),
        ],
      },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  // Static hosting cannot send headers; the server build does.
  ...(!isStaticExport && {
    async headers() {
      return [{ source: "/:path*", headers: securityHeaders }];
    },
  }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

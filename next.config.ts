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

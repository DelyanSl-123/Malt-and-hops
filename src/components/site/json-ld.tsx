import { openingHoursSpecification, socialLinks } from "@/lib/business";
import { siteUrl } from "@/lib/site";
import type { Settings } from "@/lib/types";

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function barJsonLd(s: Settings) {
  return {
    "@context": "https://schema.org",
    "@type": "BarOrPub",
    name: s.name,
    url: siteUrl,
    image: `${siteUrl}/og.jpg`,
    logo: `${siteUrl}/brand/logo.webp`,
    telephone: s.phone,
    email: s.email,
    servesCuisine: "Craft beer",
    priceRange: "€€",
    acceptsReservations: true,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.address,
      addressLocality: s.city,
      addressCountry: "BG",
    },
    openingHoursSpecification: openingHoursSpecification(s.opening_hours),
    ...(s.google_maps_url ? { hasMap: s.google_maps_url } : {}),
    sameAs: socialLinks(s).map((l) => l.href),
  };
}

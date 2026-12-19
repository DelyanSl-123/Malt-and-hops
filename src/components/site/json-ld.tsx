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
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "16:00",
        closes: "01:00",
      },
    ],
    sameAs: [`https://www.instagram.com/${s.instagram}/`],
  };
}

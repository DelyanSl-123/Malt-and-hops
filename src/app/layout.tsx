import type { Metadata, Viewport } from "next";
import { Manrope, Unbounded } from "next/font/google";
import { siteUrl } from "@/lib/site";
import { isStaticDemo } from "@/lib/base-path";
import { SessionWatcher } from "@/components/security/session-watcher";
import "./globals.css";

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin", "cyrillic"],
  weight: ["700", "900"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Малц & Хмел – крафт бира бар в Силистра",
    template: "%s | Малц & Хмел",
  },
  description:
    "Крафт бира бар в Силистра: 40+ бири на кран от 15 независими български пивоварни, събития, дегустации, резервации на маса и кегове под наем за партита.",
  applicationName: "Малц & Хмел",
  keywords: ["крафт бира", "бар Силистра", "бира на кран", "IPA", "дегустация", "кег под наем", "пивоварни"],
  openGraph: {
    type: "website",
    locale: "bg_BG",
    siteName: "Малц & Хмел",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Малц & Хмел – крафт бира бар" }],
  },
  twitter: { card: "summary_large_image" },
  // The GitHub Pages demo stays out of search results; the real site is indexed.
  robots: isStaticDemo ? { index: false, follow: false } : { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#242a26" },
    { media: "(prefers-color-scheme: light)", color: "#f4e8ce" },
  ],
};

/** Runs before first paint: applies the saved theme and the session's age confirmation. */
const bootScript = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;if(sessionStorage.getItem("age-ok")==="1")document.documentElement.dataset.age="ok"}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bg"
      data-theme="dark"
      suppressHydrationWarning
      className={`${unbounded.variable} ${manrope.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* Asks AI crawlers not to train on the text and images (not a standard: robots.txt and the 403 in proxy.ts do the real work). */}
        <meta name="robots" content="noai, noimageai" />
      </head>
      <body className="flex min-h-dvh flex-col">
        {children}
        <SessionWatcher />
      </body>
    </html>
  );
}

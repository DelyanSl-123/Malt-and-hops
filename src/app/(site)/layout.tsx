import { Suspense } from "react";
import { getSettings } from "@/lib/data";
import { Header } from "@/components/site/header";
import { Footer } from "@/components/site/footer";
import { AgeGate } from "@/components/site/age-gate";
import { CookieBanner } from "@/components/site/cookie-banner";
import { JsonLd, barJsonLd } from "@/components/site/json-ld";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <>
      <AgeGate />
      <Header instagram={settings.instagram} phone={settings.phone} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Suspense>
        <Footer />
      </Suspense>
      <CookieBanner />
      <JsonLd data={barJsonLd(settings)} />
    </>
  );
}

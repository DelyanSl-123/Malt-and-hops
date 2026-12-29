import type { Metadata } from "next";
import { getSettings, getUpcomingEvents } from "@/lib/data";
import { absoluteUrl } from "@/lib/site";
import { EventsCalendar } from "@/components/site/events-calendar";
import { Backdrop } from "@/components/site/botanicals";
import { PageHero } from "@/components/site/page-hero";
import { WaveBand } from "@/components/site/wave";
import { LinkButton } from "@/components/ui/button";
import { JsonLd } from "@/components/site/json-ld";

export const metadata: Metadata = {
  title: "Събития",
  description: "Live музика, дегустации с пивовари, релийз партита и пъб куизове. Виж календара и запази място.",
  alternates: { canonical: "/events" },
};

export default async function EventsPage() {
  const [events, s] = await Promise.all([getUpcomingEvents(), getSettings()]);
  return (
    <>
      <PageHero
        tone="red"
        eyebrow="Какво предстои"
        title="Събития"
        lead="Музика на живо, дегустации и куизове. Избери вечер и си запази място."
        image="/images/live.webp"
      />
      <div data-tone="red" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-14 pt-8 md:pb-20 md:pt-10">
          <EventsCalendar events={events} />
        </div>
      </div>
      <WaveBand tone="amber" aria-labelledby="events-cta">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 id="events-cta" className="display-l">
              Идваш с компания?
            </h2>
            <p className="mt-3 text-lg font-semibold">Запази маса отрано, за да сте заедно.</p>
          </div>
          <LinkButton href="/reservations" size="lg" arrow>
            Резервирай маса
          </LinkButton>
        </div>
      </WaveBand>
      <JsonLd
        data={events.map((e) => ({
          "@context": "https://schema.org",
          "@type": "Event",
          name: e.title,
          startDate: e.starts_at,
          description: e.description,
          image: absoluteUrl(e.image_url),
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: {
            "@type": "BarOrPub",
            name: s.name,
            address: { "@type": "PostalAddress", streetAddress: s.address, addressLocality: s.city, addressCountry: "BG" },
          },
          organizer: { "@type": "Organization", name: s.name, url: absoluteUrl("/") },
        }))}
      />
    </>
  );
}

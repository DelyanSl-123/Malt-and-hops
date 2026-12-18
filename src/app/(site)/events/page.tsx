import type { Metadata } from "next";
import { getSettings, getUpcomingEvents } from "@/lib/data";
import { absoluteUrl } from "@/lib/site";
import { EventsCalendar } from "@/components/site/events-calendar";
import { JsonLd } from "@/components/site/json-ld";

export const metadata: Metadata = {
  title: "Събития",
  description: "Live музика, дегустации с пивовари, релийз партита и пъб куизове. Виж календара и запази място.",
  alternates: { canonical: "/events" },
};

export default async function EventsPage() {
  const [events, s] = await Promise.all([getUpcomingEvents(), getSettings()]);
  return (
    <div className="container-site relative pb-24 pt-12 md:pt-16">
      <p className="eyebrow mb-3">Какво предстои</p>
      <h1 className="display-xl mb-10">Събития</h1>
      <EventsCalendar events={events} />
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
    </div>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { getSettings, getUpcomingEvents } from "@/lib/data";
import { Backdrop } from "@/components/site/botanicals";
import { ReservationForm } from "@/components/forms/reservation-form";

export const metadata: Metadata = {
  title: "Резервирай маса",
  description: "Запази маса онлайн за 30 секунди. Потвърждаваме до 15 минути. За групи над 10 души – обади се.",
  alternates: { canonical: "/reservations" },
};

export default async function ReservationsPage() {
  const [events, s] = await Promise.all([getUpcomingEvents(), getSettings()]);
  return (
    <div data-tone="amber" className="relative isolate">
      <Backdrop />
      <div className="container-site grid gap-10 pb-24 pt-10 md:pt-12 lg:grid-cols-[620fr_660fr] lg:gap-12">
        <div className="relative isolate flex min-h-[380px] flex-col justify-end overflow-hidden rounded-[var(--radius-panel)] bg-black p-8 text-cream md:p-10 lg:sticky lg:top-28 lg:min-h-[760px] lg:self-start">
          <Image
            src="/images/hero-toast.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 45vw, 100vw"
            className="-z-10 object-cover object-[50%_center]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <p className="eyebrow">Отговаряме до 15 мин.</p>
          <h1 className="mt-3 font-display text-[clamp(2.75rem,6vw,4.5rem)] font-black uppercase leading-[0.95]">
            Запази
            <br />
            маса
          </h1>
          <p className="mt-4 text-lg">
            За групи над 10 души –{" "}
            <a href={`tel:${s.phone.replace(/\s/g, "")}`} className="font-bold underline underline-offset-4">
              обади се
            </a>
            .
          </p>
        </div>
        <div className="lg:pt-6">
          <Suspense>
            <ReservationForm events={events} phone={s.phone} openingHours={s.opening_hours} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import { getGallery, getSettings } from "@/lib/data";
import { Backdrop } from "@/components/site/botanicals";
import { GalleryGrid } from "@/components/site/gallery-grid";
import { PageHero } from "@/components/site/page-hero";
import { WaveBand } from "@/components/site/wave";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Галерия",
  description: "Снимки и видео от бара: концерти, дегустации, бири и хората, които ги пият.",
  alternates: { canonical: "/gallery" },
};

/** Three photo prints thrown on the table. */
const PRINTS = ["left-[2%] top-[12%] -rotate-[9deg]", "right-[1%] top-[10%] rotate-[8deg]", "left-[29%] top-[2%] -rotate-[1deg] md:top-[20%]"];

export default async function GalleryPage() {
  const [items, s] = await Promise.all([getGallery(), getSettings()]);
  const prints = items.slice(0, 3);
  return (
    <>
      <PageHero
        tone="hop"
        eyebrow="Снимки и видео"
        title="Галерия"
        lead="Концерти, наздравици и много пяна. Така изглежда една вечер при нас."
        media={
          <div
            aria-hidden
            className="relative -z-10 mx-auto mb-2 mt-8 h-60 w-full max-w-md md:absolute md:inset-y-0 md:right-[4%] md:m-0 md:h-auto md:w-[46%] md:max-w-none"
          >
            {prints.map((g, i) => (
              <div key={g.id} className={`absolute aspect-[4/5] w-[42%] bg-cream p-2 pb-7 shadow-2xl md:p-3 md:pb-10 ${PRINTS[i]}`}>
                <div className="relative size-full overflow-hidden">
                  <Image src={g.poster_url ?? g.url} alt="" fill priority sizes="(min-width: 768px) 20vw, 42vw" className="object-cover" />
                </div>
              </div>
            ))}
          </div>
        }
      />
      <div data-tone="hop" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-14 pt-8 md:pb-20 md:pt-10">
          <GalleryGrid items={items} />
        </div>
      </div>
      {s.instagram && (
        <WaveBand tone="copper" aria-labelledby="gallery-cta">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 id="gallery-cta" className="display-l">
                Снима ли при нас?
              </h2>
              <p className="mt-3 text-lg font-semibold">Отбележи @{s.instagram} в Instagram.</p>
            </div>
            <a href={`https://www.instagram.com/${s.instagram}/`} target="_blank" rel="noopener noreferrer" className={buttonClass("cream", "lg")}>
              Към Instagram
            </a>
          </div>
        </WaveBand>
      )}
    </>
  );
}

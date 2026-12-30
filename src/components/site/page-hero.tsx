import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "../ui/cn";
import { WaveEdge, type Tone } from "./wave";

/**
 * Header of the inner pages: a block in the page's own colour, with the photo poured in from the side
 * (from the top on phones) along a wavy edge.
 */
export function PageHero({
  tone,
  eyebrow,
  title,
  lead,
  image,
  imageClass,
  media,
  children,
}: {
  tone: Tone;
  eyebrow: string;
  title: ReactNode;
  lead: string;
  image?: string;
  imageClass?: string;
  /** Replaces the photo, e.g. with a collage. */
  media?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section data-tone={tone} className="tone-fill relative isolate overflow-hidden">
      {/* One curve for wide screens (left edge), one for phones (bottom edge). */}
      <svg aria-hidden focusable="false" className="absolute size-0">
        <clipPath id="hero-pour" clipPathUnits="objectBoundingBox">
          <path d="M.14 0C.02 .18 .24 .3 .13 .5S-.04 .8 .1 1H1V0Z" />
        </clipPath>
        <clipPath id="hero-pour-down" clipPathUnits="objectBoundingBox">
          <path d="M0 0H1V.86C.84 .98 .7 .8 .5 .9S.16 1.02 0 .88Z" />
        </clipPath>
      </svg>
      {image && (
        <div className="hero-photo relative -z-10 aspect-[4/3] sm:aspect-[2/1] md:absolute md:inset-y-0 md:right-0 md:aspect-auto md:w-[52%]">
          <Image src={image} alt="" fill priority sizes="(min-width: 768px) 52vw, 100vw" className={cn("object-cover", imageClass)} />
        </div>
      )}
      {media}
      <div className="container-site flex flex-col justify-center pb-20 pt-6 md:min-h-[520px] md:pb-32 md:pt-16">
        <div className="md:max-w-[50%]">
          <p className="eyebrow mb-3">{eyebrow}</p>
          <h1 className="hero-title">{title}</h1>
          <p className="mt-5 max-w-md text-lg font-semibold leading-relaxed">{lead}</p>
          {children && <div className="mt-7 flex flex-wrap items-center gap-3">{children}</div>}
        </div>
      </div>
      <WaveEdge className="fill-bg-page" />
    </section>
  );
}

/** Rounded fact label for the hero. */
export function HeroFact({ children }: { children: ReactNode }) {
  return <span className="rounded-full border-[1.5px] border-current px-4 py-2 text-sm font-extrabold">{children}</span>;
}

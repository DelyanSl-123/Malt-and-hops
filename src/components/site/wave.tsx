import type { ReactNode } from "react";
import { cn } from "../ui/cn";

export type Tone = "amber" | "copper" | "red" | "stout" | "hop" | "leaf" | "bottle";

/** Tones in the order lists cycle through them, so neighbours always differ. */
export const TONES: Tone[] = ["copper", "bottle", "red", "stout"];

/** Foam-like edge painted in the colour of the section that follows (`fill`). Sits at the bottom of its parent. */
export function WaveEdge({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 1440 110"
      preserveAspectRatio="none"
      className={cn("pointer-events-none absolute inset-x-0 h-10 w-full md:h-20", flip ? "-top-px rotate-180" : "-bottom-px", className)}
    >
      <path opacity=".35" d="M0 40C140 0 260 80 430 50S720-10 900 34S1220 84 1440 20V110H0Z" />
      <path d="M0 74C160 34 300 108 480 80S780 30 960 68S1270 108 1440 60V110H0Z" />
    </svg>
  );
}

/** Full-width coloured section with wavy edges, to break up a long page. */
export function WaveBand({ tone, children, className, ...rest }: { tone: Tone; children: ReactNode; className?: string; "aria-labelledby"?: string }) {
  return (
    <section data-tone={tone} className={cn("tone-fill relative isolate", className)} {...rest}>
      <WaveEdge flip className="fill-bg-page" />
      <div className="container-site py-20 md:py-32">{children}</div>
      <WaveEdge className="fill-bg-page" />
    </section>
  );
}

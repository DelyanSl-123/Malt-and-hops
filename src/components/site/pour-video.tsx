"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { withBasePath } from "@/lib/base-path";

/**
 * Silent loop of a beer being poured. It downloads and plays only while on screen,
 * does not start by itself for visitors who prefer reduced motion, and can be paused.
 */
export function PourVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const pausedByVisitor = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) pausedByVisitor.current = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) video.pause();
        // Browsers may refuse autoplay (e.g. battery saver): the poster and the button stay.
        else if (!pausedByVisitor.current) video.play().catch(() => {});
      },
      { threshold: 0.25 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    pausedByVisitor.current = !video.paused;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-panel)] bg-black">
      <video
        ref={ref}
        className="size-full object-cover"
        src={withBasePath("/video/pour.mp4")}
        poster={withBasePath("/video/pour-poster.webp")}
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        aria-label="Наливане на бира от крана в чаша с шишарка хмел"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Спри видеото" : "Пусни видеото"}
        className="absolute bottom-4 right-4 grid size-12 place-items-center rounded-full bg-black/55 text-cream transition hover:bg-black/75"
      >
        {playing ? <Pause className="size-5 fill-current" aria-hidden /> : <Play className="size-5 fill-current" aria-hidden />}
      </button>
    </div>
  );
}

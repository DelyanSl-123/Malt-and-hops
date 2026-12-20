import Image from "next/image";
import Link from "next/link";
import { cn } from "../ui/cn";
import { withBasePath } from "@/lib/base-path";

export function LogoMark({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/logo-emblem.webp"
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full ring-1 ring-accent/60", className)}
      priority
    />
  );
}

/** Logo linking home. The emblem already carries the name; `showName` adds it as text too. */
export function Logo({
  className,
  markClassName,
  showName = true,
}: {
  className?: string;
  markClassName?: string;
  showName?: boolean;
}) {
  return (
    <Link href="/" className={cn("flex items-center gap-3", className)} aria-label="Малц & Хмел – начало">
      <LogoMark size={showName ? 56 : 128} className={markClassName} />
      {showName && (
        <span className="font-display text-[15px] font-black uppercase tracking-tight sm:text-lg">Малц &amp; Хмел</span>
      )}
    </Link>
  );
}

/** The animated logo video (Хмелко lifts his glasses and winks). Falls back to the static logo. */
export function LogoVideo({ className }: { className?: string }) {
  return (
    <video
      className={cn("h-full w-full object-contain", className)}
      src={withBasePath("/brand/logo-animated.mp4")}
      poster={withBasePath("/brand/logo-poster.jpg")}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-label="Хмелко – брадат талисман от хмел, вдига очилата си и намига"
    />
  );
}

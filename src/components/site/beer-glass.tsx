import { useId } from "react";
import { cn } from "../ui/cn";

/** Pint glass filled with a beer colour. Decorative. */
export function BeerGlass({ color, className }: { color: string; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 -3 64 91" aria-hidden focusable="false" className={cn("h-20 w-auto", className)}>
      <clipPath id={id}>
        <path d="M9 10H55L49 80Q48.500 84 44 84H20Q15.500 84 15 80Z" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="64" height="88" fill={color} />
        <path d="M14 26L19 80" stroke="#fff" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" />
        <g fill="#fff" fillOpacity=".5">
          <circle cx="32" cy="66" r="1.800" />
          <circle cx="40" cy="52" r="2.200" />
          <circle cx="29" cy="44" r="1.500" />
          <circle cx="37" cy="36" r="1.500" />
        </g>
        <path d="M0 0H64V24C58 31 53 22 46 26S35 31 28 26S14 30 0 24Z" fill="#fff6e0" />
      </g>
      <path d="M9 10C5 3 15-1 20 4C25-2 36-1 39 4C46-1 58 2 55 10" fill="#fff6e0" stroke="currentColor" strokeOpacity=".55" strokeWidth="2" />
      <path d="M9 10H55L49 80Q48.500 84 44 84H20Q15.500 84 15 80Z" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="2" />
    </svg>
  );
}

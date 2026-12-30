import { useId } from "react";

/** One hop bract: a pointed scale hanging from (x, y). */
const bract = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y}C${x - w} ${y + h * 0.15} ${x - w * 0.85} ${y + h * 0.75} ${x} ${y + h}C${x + w * 0.85} ${y + h * 0.75} ${x + w} ${y + h * 0.15} ${x} ${y}Z`;

/** Bracts from the tip up, so the upper rows overlap the lower ones like on a real cone. */
const HOP_ROWS: [y: number, count: number, spread: number, w: number][] = [
  [118, 1, 0, 15],
  [98, 2, 20, 16],
  [78, 3, 25, 18],
  [57, 4, 23, 18],
  [36, 3, 28, 19],
  [18, 2, 26, 18],
  [6, 1, 0, 18],
];

/** Hop cone, about 100 × 160, hanging from (0, 0). Colours come from the .botanical-* classes. */
function Hop() {
  return (
    <g>
      <path d="M0 8C-2-8 6-22 2-36" fill="none" className="botanical-line" />
      <path d="M2-14C18-40 48-42 62-26C50-8 22-2 2-14ZM2-14C22-20 40-26 62-26" className="botanical-leaf" />
      {HOP_ROWS.flatMap(([y, n, spread, w]) =>
        Array.from({ length: n }, (_, i) => {
          const x = (i - (n - 1) / 2) * spread;
          return <path key={`${y}-${i}`} d={bract(x, y, w, 40)} className="botanical-hop" />;
        }),
      )}
    </g>
  );
}

/** Ear of barley, about 70 × 260, growing up from (0, 0). */
function Barley() {
  return (
    <g>
      <path d="M0 0C6-60-4-100 0-230" fill="none" className="botanical-line" />
      {Array.from({ length: 7 }, (_, i) => {
        const y = -92 - i * 19;
        return [-1, 1].map((s) => (
          <g key={`${i}${s}`} transform={`translate(0 ${y}) rotate(${s * 28})`}>
            <path d="M0-26L0-78" fill="none" className="botanical-line" />
            <path d="M0 0C-10-8-9-22 0-32C9-22 10-8 0 0Z" className="botanical-grain" />
          </g>
        ));
      })}
      <path d="M0-216C-9-226-8-242 0-252C8-242 9-226 0-216Z" className="botanical-grain" />
    </g>
  );
}

/**
 * Drawn background for the inner pages: hops, barley, bubbles and contour lines, repeated down the page.
 * Purely decorative. The parent needs `relative isolate`; colours follow the page's data-tone.
 */
export function Backdrop() {
  const id = useId();
  return (
    <div aria-hidden className="backdrop pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="backdrop-glow absolute inset-0" />
      <svg className="absolute inset-0 size-full" focusable="false">
        <defs>
          <pattern id={id} width="1500" height="1300" patternUnits="userSpaceOnUse">
            <g className="botanical-contour" fill="none">
              {[0, 1, 2, 3, 4].map((i) => (
                <path key={i} d={`M0 ${330 + i * 26}C250 ${200 + i * 34} 480 ${470 + i * 14} 750 ${340 + i * 26}S1250 ${210 + i * 30} 1500 ${330 + i * 26}`} />
              ))}
              {[0, 1, 2, 3].map((i) => (
                <path key={i} d={`M0 ${960 + i * 28}C300 ${1090 + i * 18} 500 ${850 + i * 32} 750 ${960 + i * 28}S1200 ${1080 + i * 16} 1500 ${960 + i * 28}`} />
              ))}
            </g>
            <g transform="translate(1385 130) rotate(14) scale(1.5)"><Hop /></g>
            <g transform="translate(1250 90) rotate(-12) scale(.85)"><Hop /></g>
            <g transform="translate(20 760) rotate(16) scale(1.35)"><Barley /></g>
            <g transform="translate(96 800) rotate(30) scale(1.05)"><Barley /></g>
            <g transform="translate(330 905) rotate(-14) scale(1.1)"><Hop /></g>
            <g transform="translate(1440 1010) rotate(-18) scale(1.4)"><Barley /></g>
            <g transform="translate(860 610) rotate(24) scale(.8)"><Hop /></g>
            <g className="botanical-bubbles">
              {[
                [300, 90, 14], [340, 130, 7], [276, 150, 5], [700, 180, 10], [735, 150, 5],
                [1130, 560, 16], [1165, 510, 8], [1120, 490, 5], [560, 1150, 12], [600, 1105, 6], [1010, 1200, 9],
              ].map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
              ))}
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}

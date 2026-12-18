const STYLES = ["IPA", "Stout", "Sour", "Lager", "Porter", "Pilsner", "Weiss", "NEIPA"];

export function StyleMarquee() {
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {STYLES.map((s) => (
        <span key={s} className="flex items-center">
          <span className="px-6 font-display text-2xl font-black uppercase md:px-8 md:text-[2rem]">{s}</span>
          <span className="text-2xl" aria-hidden>
            ✸
          </span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="overflow-hidden bg-accent py-3.5 text-forest md:py-5">
      <p className="sr-only">Стилове: {STYLES.join(", ")}</p>
      <div className="flex w-max animate-marquee" aria-hidden>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

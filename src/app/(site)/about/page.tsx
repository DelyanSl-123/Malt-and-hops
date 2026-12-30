import type { Metadata } from "next";
import Image from "next/image";
import { getBeers, getBreweries, getSettings } from "@/lib/data";
import { LogoVideo } from "@/components/site/logo";
import { Backdrop } from "@/components/site/botanicals";
import { WaveEdge } from "@/components/site/wave";
import { Reveal } from "@/components/ui/reveal";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "За нас",
  description: "Бар за хора, които обичат хубава бира. Историята на Малц & Хмел, екипът и Хмелко.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const [s, beers, breweries] = await Promise.all([getSettings(), getBeers(), getBreweries()]);
  const stats = [
    { value: `${beers.filter((b) => b.on_tap).length}+`, label: "Бири на кран" },
    { value: String(breweries.length), label: "Пивоварни" },
    { value: String(s.founded), label: "Отворихме" },
    { value: "∞", label: "Наздраве" },
  ];
  return (
    <>
      <section className="relative isolate flex min-h-[460px] items-end overflow-hidden bg-black text-cream md:min-h-[640px]">
        <Image src="/images/interior.webp" alt="Интериорът на бара вечер" fill priority sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <div className="container-site pb-20 md:pb-28">
          <p className="eyebrow mb-3">За нас</p>
          <h1 className="max-w-4xl font-display text-[clamp(2.25rem,5.5vw,4.25rem)] font-black uppercase leading-[0.98]">
            Бар за хора, които обичат хубава бира.
          </h1>
        </div>
        <WaveEdge className="fill-bg-page" />
      </section>

      <div data-tone="amber" className="relative isolate">
        <Backdrop />
        <div className="container-site pb-24 pt-10 md:pt-12">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {stats.map((st, i) => (
              <li key={st.label}>
                <Reveal delay={i * 0.06} className="rounded-[var(--radius-card)] bg-surface p-6">
                  <p className="font-display text-4xl font-black text-accent-text">{st.value}</p>
                  <p className="label mt-1">{st.label}</p>
                </Reveal>
              </li>
            ))}
          </ul>

          <p className="mt-12 max-w-3xl text-xl leading-relaxed text-muted">{s.about}</p>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-[1.13fr_1fr]">
            <Reveal className="flex flex-col items-center justify-center rounded-[var(--radius-panel)] bg-accent p-8 text-center text-forest md:p-12">
              <div className="aspect-square w-full max-w-56 overflow-hidden rounded-2xl bg-black md:max-w-72">
                <LogoVideo />
              </div>
              <p className="mt-6 font-display text-lg font-black uppercase leading-tight sm:text-2xl md:text-[2rem]">
                Малц, хмел
                <br />
                и добра компания.
              </p>
            </Reveal>
            <Reveal delay={0.1} className="relative min-h-[360px] overflow-hidden rounded-[var(--radius-panel)]">
              <Image
                src="/images/brewer.webp"
                alt="Пивовар оглежда прясно налята бира"
                fill
                sizes="(min-width: 768px) 45vw, 100vw"
                className="object-cover"
              />
            </Reveal>
          </div>

          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              { src: "/images/bartender.webp", alt: "Нашата барманка с халба" },
              { src: "/images/friends.webp", alt: "Приятели на маса в бара" },
              { src: "/images/hops.webp", alt: "Хмел и малц" },
            ].map((img, i) => (
              <li key={img.src}>
                <Reveal delay={i * 0.08} className="relative aspect-[427/420] overflow-hidden rounded-[var(--radius-panel)]">
                  <Image src={img.src} alt={img.alt} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                </Reveal>
              </li>
            ))}
          </ul>

          <section className="mt-16 rounded-[var(--radius-panel)] border border-line bg-surface p-8 md:p-12" aria-labelledby="responsible">
            <h2 id="responsible" className="heading text-2xl md:text-3xl">
              Пием с мярка
            </h2>
            <p className="mt-4 max-w-3xl leading-relaxed text-muted">
              Сервираме алкохол само на хора над 18 години и може да поискаме документ за самоличност. Не сервираме на видимо пияни гости. Ако караш –
              имаме безалкохолни бири и лимонади, а барманът с радост ще ти извика такси.
            </p>
            <LinkButton href="/contact" variant="outline" className="mt-6" arrow>
              Как да ни намериш
            </LinkButton>
          </section>
        </div>
      </div>
    </>
  );
}

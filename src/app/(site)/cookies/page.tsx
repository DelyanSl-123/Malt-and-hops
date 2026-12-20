import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Бисквитки",
  description: "Какво съхранява сайтът на Малц & Хмел в браузъра ти и как да промениш избора си.",
  alternates: { canonical: "/cookies" },
};

const ROWS = [
  ["age-ok", "Запомня, че си потвърдил(а), че си над 18 г.", "Необходима", "До затваряне на браузъра"],
  ["theme", "Тъмна или светла тема", "Необходима", "Докато не я изтриеш"],
  ["cookie-consent", "Изборът ти за бисквитките", "Необходима", "Докато не я изтриеш"],
  ["Google Maps", "Вградената карта на страница „Контакти“", "Трета страна, само със съгласие", "Според Google"],
  ["sb-* (само админ)", "Вход в админ панела за персонала", "Необходима", "До изход"],
];

export default function CookiesPage() {
  return (
    <article className="container-site max-w-4xl pb-24 pt-12 md:pt-16">
      <h1 className="display-l">Бисквитки</h1>
      <p className="mt-5 leading-relaxed text-muted">
        Сайтът не използва рекламни или аналитични бисквитки. Съхраняваме само необходимото, за да работи, а съдържание от
        трети страни (Google Maps) зареждаме едва след като го разрешиш. Можеш да промениш избора си по всяко време от
        „Настройки на бисквитките“ във футъра.
      </p>
      <div className="relative mt-8 overflow-x-auto rounded-[var(--radius-card)] border border-line">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-surface">
            <tr>
              {["Име", "За какво", "Вид", "Срок"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 label">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r[0]} className="border-t border-line">
                {r.map((c, i) => (
                  <td key={i} className={i === 0 ? "px-4 py-3 font-bold" : "px-4 py-3 text-muted"}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { CookieSettingsLink } from "@/components/site/cookie-banner";
import { LegalPage, LegalTable, type LegalSection } from "@/components/site/legal";

export const metadata: Metadata = {
  title: "Бисквитки",
  description: "Какво съхранява сайтът на Малц & Хмел в браузъра ти и как да промениш избора си.",
  alternates: { canonical: "/cookies" },
};

const HEAD = ["Име", "За какво", "Къде", "Срок"];

/** Keep in step with the code: every localStorage / sessionStorage / cookie key the site writes. */
const NECESSARY = [
  ["age-ok", "Помни, че си потвърдил(а), че си над 18 г.", "Хранилище на сесията", "До затваряне на раздела"],
  ["cookie-consent", "Помни избора ти за бисквитките", "Локално хранилище", "Докато не го промениш или изтриеш"],
  ["theme", "Тъмна или светла тема, ако я смениш", "Локално хранилище", "Докато не я изтриеш"],
  ["sb-…", "Вход в профила (Supabase); само ако влезеш", "Бисквитка или локално хранилище", "До изход. Самата сесия важи до 30 мин. без действие и най-много 8 часа"],
  ["mh:seen-statuses:…", "Показва точка при новост по твоите заявки; само при вход като клиент", "Локално хранилище", "Докато не го изтриеш"],
  ["malt-2fa-attempts", "Брои грешните кодове при двуфакторен вход", "Хранилище на сесията", "До успешен вход или затваряне на раздела"],
];

const THIRD_PARTY = [["Google Maps", "Вградената карта на страница „Контакти“", "Бисквитки на Google", "Определя се от Google"]];

export default function CookiesPage() {
  const sections: LegalSection[] = [
    {
      id: "necessary",
      title: "Необходими",
      body: (
        <>
          <p>Без тях сайтът или избрана от теб функция не работи, затова законът не изисква съгласие за тях (чл. 4а от Закона за електронната търговия).</p>
          <LegalTable label="Необходими записи" head={HEAD} rows={NECESSARY} />
        </>
      ),
    },
    {
      id: "third-party",
      title: "От трети страни, само със съгласие",
      body: (
        <>
          <p>Картата се зарежда едва след като я разрешиш. Дотогава към Google не се изпраща нищо.</p>
          <LegalTable label="Записи от трети страни" head={HEAD} rows={THIRD_PARTY} />
          <p>
            Повече за тях:{" "}
            <a href="https://policies.google.com/privacy?hl=bg" target="_blank" rel="noopener noreferrer">
              политика на Google
            </a>
            .
          </p>
        </>
      ),
    },
    {
      id: "choice",
      title: "Как да промениш избора си",
      body: (
        <>
          <p>По всяко време можеш да дадеш или оттеглиш съгласието си оттук или от футъра. Отказът не ограничава сайта, само картата остава скрита.</p>
          <p className="[&_button]:min-h-11 [&_button]:font-bold [&_button]:text-accent-text [&_button]:underline [&_button]:underline-offset-4">
            <CookieSettingsLink />
          </p>
          <p>
            Вече поставените бисквитки на Google и всички записи на сайта можеш да изтриеш от настройките на браузъра си. Как обработваме
            лични данни пише в <Link href="/privacy">„Поверителност“</Link>.
          </p>
        </>
      ),
    },
  ];
  return (
    <LegalPage
      path="/cookies"
      title="Бисквитки"
      intro={<p>Сайтът не използва рекламни или аналитични бисквитки. Пазим в браузъра ти само необходимото, за да работи.</p>}
      sections={sections}
    />
  );
}

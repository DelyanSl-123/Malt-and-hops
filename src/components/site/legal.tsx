import Link from "next/link";
import type { ReactNode } from "react";
import { COMPANY, LEGAL_PAGES, LEGAL_UPDATED } from "@/lib/legal";
import type { Settings } from "@/lib/types";
import { telHref } from "@/lib/business";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Shared frame of the legal pages: title, date, contents, numbered sections, links to the others. */
export function LegalPage({ path, title, intro, sections }: { path: string; title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <article className="container-site pb-24 pt-12 md:pt-16">
      <div className="max-w-3xl">
        <h1 className="display-l">{title}</h1>
        <p className="mt-4 text-sm text-muted">В сила от {LEGAL_UPDATED}</p>
        <div className="mt-5 leading-relaxed text-muted">{intro}</div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[17rem_minmax(0,48rem)] lg:gap-16">
        <nav aria-label="Съдържание" className="self-start rounded-[var(--radius-card)] bg-surface p-5 lg:sticky lg:top-28">
          <p className="label text-accent-text">Съдържание</p>
          <ol className="mt-2 text-[15px]">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex min-h-11 items-center gap-2 py-1.5 leading-snug hover:text-accent-text lg:min-h-9">
                  <span className="w-6 shrink-0 text-muted">{i + 1}.</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="space-y-10 leading-relaxed text-muted [&_a]:text-accent-text [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-fg [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`} className="scroll-mt-28 [&_p]:mt-3">
              <h2 id={`${s.id}-t`} className="heading text-2xl text-fg">
                {i + 1}. {s.title}
              </h2>
              {s.body}
            </section>
          ))}
          <p className="flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-6">
            {LEGAL_PAGES.filter((p) => p.href !== path).map((p) => (
              <Link key={p.href} href={p.href}>
                {p.label}
              </Link>
            ))}
          </p>
        </div>
      </div>
    </article>
  );
}

function Pending() {
  return <mark className="rounded bg-hot px-2 py-0.5 text-sm font-bold text-white">предстои попълване</mark>;
}

/** Who runs the site: company details from lib/legal.ts, contacts from the admin settings. */
export function CompanyDetails({ s }: { s: Settings }) {
  const rows: [string, ReactNode][] = [
    ["Фирма", COMPANY.legalName || <Pending key="p" />],
    ["ЕИК", COMPANY.eik || <Pending key="p" />],
    ["Седалище и адрес на управление", COMPANY.registeredAddress || <Pending key="p" />],
    ...(COMPANY.vat ? [["ДДС номер", COMPANY.vat] as [string, ReactNode]] : []),
    ["Обект", `${s.name}, ${s.address}, ${s.city}`],
    ["Телефон", <a key="t" href={telHref(s.phone)}>{s.phone}</a>],
    ["Имейл", <a key="e" href={`mailto:${s.email}`} className="[overflow-wrap:anywhere]">{s.email}</a>],
  ];
  return (
    <dl className="mt-4 divide-y divide-line rounded-[var(--radius-card)] border border-line px-5">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
          <dt className="text-sm">{k}</dt>
          <dd className="font-bold text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Table that scrolls sideways inside its own box on phones. */
export function LegalTable({ label, head, rows }: { label: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="relative mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-line">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-surface text-fg">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="label px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((c, j) => (
                <td key={j} className={j === 0 ? "px-4 py-3 font-bold text-fg" : "px-4 py-3"}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

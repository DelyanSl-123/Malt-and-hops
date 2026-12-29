/**
 * Company details the law requires on the site (чл. 4 ЗЕТ, чл. 47 ЗЗП). Fill them in from the
 * client's Commercial Register entry; never guess. While a value is empty, the legal pages show
 * a visible "предстои попълване" marker in its place.
 */
export const COMPANY = {
  /** Registered name with legal form, e.g. „Име“ ЕООД. */
  legalName: "",
  /** ЕИК from the Commercial Register. */
  eik: "",
  /** Registered office and management address. */
  registeredAddress: "",
  /** ДДС номер (BG…). Leave empty when the company is not registered; the row is then hidden. */
  vat: "",
};

/** Date of the current wording. Change it with every edit of the legal texts. */
export const LEGAL_UPDATED = "29 декември 2026 г.";

export const LEGAL_PAGES = [
  { href: "/terms", label: "Общи условия" },
  { href: "/privacy", label: "Поверителност" },
  { href: "/cookies", label: "Бисквитки" },
] as const;

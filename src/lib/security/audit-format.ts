// Redaction and diffs for the audit log, same rules as public.audit_redact()/audit_diff() in
// supabase/migrations/20261220400000_security.sql (used by the demo mode's in-memory log).

export type AuditValue = string | number | boolean | null | { from: AuditValue; to: AuditValue };

const SECRET = /(password|token|secret|code_hash|captcha|cookie|otp)/i;
const PERSONAL_TEXT = new Set(["name", "full_name", "address", "note", "message"]);

export function maskValue(key: string, value: unknown): AuditValue {
  if (SECRET.test(key)) return "[redacted]";
  if (value === null || value === undefined || value === "") return (value as null) ?? null;
  if (typeof value === "number" || typeof value === "boolean") return value;
  const s = typeof value === "string" ? value : JSON.stringify(value);
  if (key === "email") return `${s.slice(0, 1)}***${s.includes("@") ? s.slice(s.indexOf("@")) : ""}`;
  if (key === "phone") return `***${s.replace(/\D/g, "").slice(-4)}`;
  if (PERSONAL_TEXT.has(key)) return `${[...s][0]}***`;
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
}

export function redactForLog(data: Record<string, unknown>): Record<string, AuditValue> {
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, maskValue(k, v)]));
}

/** Changed fields only, old -> new, redacted. */
export function auditDiff(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, AuditValue> {
  const out: Record<string, AuditValue> = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (k === "updated_at") continue;
    if (JSON.stringify(before[k]) === JSON.stringify(after[k])) continue;
    out[k] = { from: maskValue(k, before[k]), to: maskValue(k, after[k]) };
  }
  return out;
}

/** Bulgarian labels for the admin log view. */
export const ACTION_LABELS: Record<string, string> = {
  "auth.login.password_ok": "Вход: паролата е вярна",
  "auth.login.wrong_password": "Вход: грешна парола",
  "auth.login.rate_limited": "Вход: твърде много опити",
  "auth.2fa.pending": "Вход: чака код",
  "auth.2fa.ok": "Вход: кодът е верен",
  "auth.2fa.wrong_code": "Вход: грешен код",
  "auth.2fa.too_many": "Вход: 5 грешни кода",
  "auth.2fa.enable": "2FA включено",
  "auth.2fa.disable": "2FA изключено",
  "auth.recovery_code.used": "Код за възстановяване използван",
  "auth.recovery_code.wrong": "Грешен код за възстановяване",
  "auth.recovery_codes.regenerated": "Нови кодове за възстановяване",
  "auth.session.created": "Нова сесия",
  "auth.session.expired": "Сесията изтече",
  "auth.logout": "Изход",
  "auth.signup": "Регистрация",
  "auth.password.changed": "Смяна на парола",
  "auth.password.reset_requested": "Поискана нова парола",
  "security.rate_limited": "Ограничение на опитите",
  "security.permission_denied": "Отказан достъп",
  "system.audit.purged": "Изчистен стар журнал",
  "security.audit.exported": "Изтеглен журнал (CSV)",
};

export function actionLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  const m = /^data\.([a-z_]+)\.(created|updated|deleted)$/.exec(action);
  if (m) return `${TABLE_LABELS[m[1]] ?? m[1]}: ${{ created: "създаден", updated: "променен", deleted: "изтрит" }[m[2]]}`;
  return action;
}

export const TABLE_LABELS: Record<string, string> = {
  profiles: "Профил",
  breweries: "Пивоварна",
  beers: "Бира",
  events: "Събитие",
  keg_packages: "Кег пакет",
  gallery_items: "Галерия",
  settings: "Настройки",
  reservations: "Резервация",
  keg_requests: "Заявка за кег",
  contact_messages: "Съобщение",
  reviews: "Отзив",
};

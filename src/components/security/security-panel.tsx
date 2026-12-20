"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { AlertTriangle, Check, Copy, Download, ShieldCheck, ShieldOff } from "lucide-react";
import {
  beginTwoFactorSetup,
  confirmTwoFactorSetup,
  disableTwoFactor,
  getSecurityStatus,
  mySecurityEvents,
  regenerateRecoveryCodes,
  replaceTwoFactor,
  type MySecurityEvent,
  type SecurityStatus,
} from "@/lib/actions/security";
import { withBasePath } from "@/lib/base-path";
import { formatSecret } from "@/lib/security/codes";
import { actionLabel } from "@/lib/security/audit-format";
import { PasswordField } from "@/components/forms/password-field";
import { Button } from "@/components/ui/button";
import { CodeInput } from "./code-input";

type User = Extract<SecurityStatus, { kind: "user" }>;
type Setup = { factorId: string; secret: string; uri: string; qr: string };
type View = { step: "status" } | { step: "setup"; setup: Setup } | { step: "codes"; codes: string[]; fresh: boolean } | { step: "regenerate" } | { step: "disable" } | { step: "replace" };

function go(path: string) {
  window.location.assign(withBasePath(path));
}

const card = "rounded-[var(--radius-card)] bg-surface p-6";

/** Shown when a step fails on the network or the database (never leave the button spinning). */
const FAILED = "Не успяхме да завършим стъпката. Опресни страницата: ако двуфакторният вход е включен, създай нови резервни кодове.";

/** "My account → Security": two-factor sign-in (authenticator app + recovery codes) and recent sign-ins. */
export function SecurityPanel() {
  const params = useSearchParams();
  const required = params.get("required") === "1";
  const recovered = params.get("recovered") === "1";
  const [user, setUser] = useState<User | null>(null);
  const [events, setEvents] = useState<MySecurityEvent[]>([]);
  const [view, setView] = useState<View>({ step: "status" });

  const [version, setVersion] = useState(0);
  // The new key from the "replace" step, handed to the setup step when that step finishes.
  const newSetup = useRef<Setup | null>(null);

  useEffect(() => {
    let alive = true;
    getSecurityStatus().then((s) => {
      if (!alive) return;
      if (s.kind === "guest") {
        go(`/login/?next=${encodeURIComponent("/account/security/")}${s.expired ? `&reason=${s.expired}` : ""}`);
        return;
      }
      if (s.pending) {
        go(`/login/2fa/?next=${encodeURIComponent("/account/security/")}`);
        return;
      }
      setUser(s);
      mySecurityEvents().then((e) => alive && setEvents(e));
    });
    return () => {
      alive = false;
    };
  }, [version]);

  if (!user) return <p className="text-muted">Зареждаме…</p>;

  const done = () => {
    setView({ step: "status" });
    setVersion((v) => v + 1);
  };

  return (
    <div className="space-y-8">
      {required && !user.mfaEnabled && (
        <p role="alert" className="rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
          Служителите и админите влизат с код от телефона. Включи двуфакторния вход, за да отвориш админ панела.
        </p>
      )}
      {recovered && !user.mfaEnabled && (
        <p role="status" className="rounded-2xl bg-accent/15 px-5 py-4 text-sm font-bold">
          Влезе с код за възстановяване и двуфакторният вход се изключи. Настрой го отново с телефона, който ползваш сега.
        </p>
      )}

      {view.step === "status" && <Status user={user} onEnable={setView} onManage={setView} />}
      {view.step === "setup" && <SetupStep setup={view.setup} onDone={(codes) => setView({ step: "codes", codes, fresh: true })} onCancel={done} />}
      {view.step === "codes" && <RecoveryCodes codes={view.codes} email={user.email} onDone={done} />}
      {view.step === "regenerate" && (
        <ConfirmWithCode
          title="Нови резервни кодове"
          text="Старите кодове спират да работят. Потвърди с паролата и текущ код от приложението."
          submitLabel="Създай нови кодове"
          action={regenerateRecoveryCodes}
          onDone={(codes) => setView({ step: "codes", codes: codes ?? [], fresh: false })}
          onCancel={done}
        />
      )}
      {view.step === "replace" && (
        <ConfirmWithCode
          title="Смени телефона или ключа"
          text="Старият ключ спира да работи и веднага настройваш нов. Потвърди с паролата и текущ код от приложението."
          submitLabel="Продължи"
          action={async (pw, code) => {
            const r = await replaceTwoFactor(pw, code);
            if (!r.ok) return r;
            newSetup.current = r;
            return { ok: true as const, codes: [] };
          }}
          onDone={() => (newSetup.current ? setView({ step: "setup", setup: newSetup.current }) : done())}
          onCancel={done}
        />
      )}
      {view.step === "disable" && (
        <ConfirmWithCode
          title="Изключи двуфакторния вход"
          text="След това за вход ще стига само паролата. Потвърди с паролата и текущ код от приложението."
          submitLabel="Изключи"
          danger
          action={async (pw, code) => {
            const r = await disableTwoFactor(pw, code);
            return r.ok ? { ok: true as const, codes: [] } : { ok: false as const, message: r.message ?? "Не успяхме.", field: r.field };
          }}
          onDone={done}
          onCancel={done}
        />
      )}

      <section aria-labelledby="sec-events">
        <h2 id="sec-events" className="heading text-2xl">
          Последни влизания и промени
        </h2>
        {events.length === 0 ? (
          <p className="mt-4 text-muted">Още няма записи.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-[var(--radius-card)] bg-surface">
            {events.map((e, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span className={e.result === "success" ? "" : "font-bold text-hot"}>{actionLabel(e.action)}
                  {e.result === "failure" ? " (неуспешно)" : e.result === "blocked" ? " (спряно)" : ""}
                </span>
                <time dateTime={e.at} className="text-muted">
                  {new Date(e.at).toLocaleString("bg-BG", { timeZone: "Europe/Sofia", dateStyle: "short", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">Непознат вход? Смени паролата веднага и пиши ни.</p>
      </section>
    </div>
  );
}

function Status({ user, onEnable, onManage }: { user: User; onEnable: (v: View) => void; onManage: (v: View) => void }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  async function start() {
    setPending(true);
    setError(undefined);
    const r = await beginTwoFactorSetup().catch(() => ({ ok: false as const, message: FAILED }));
    setPending(false);
    if (!r.ok) return setError(r.message);
    onEnable({ step: "setup", setup: r });
  }
  if (!user.mfaEnabled) {
    return (
      <section className={card} aria-labelledby="mfa-title">
        <p className="flex items-center gap-2 text-sm font-bold text-muted">
          <ShieldOff className="size-5" aria-hidden /> Изключен
        </p>
        <h2 id="mfa-title" className="heading mt-2 text-2xl">
          Двуфакторен вход
        </h2>
        <p className="mt-2 text-muted">
          Освен паролата при вход ще въвеждаш и 6-цифрен код от приложение на телефона (Google Authenticator, Microsoft Authenticator, 1Password,
          Aegis). Така някой с твоята парола пак не може да влезе.
          {user.mfaRequired ? " За служители и админи е задължителен." : " По желание за клиенти."}
        </p>
        {error && (
          <p role="alert" className="mt-4 text-sm font-bold text-hot">
            {error}
          </p>
        )}
        <Button className="mt-5" onClick={start} disabled={pending}>
          {pending ? "Подготвяме…" : "Включи двуфакторен вход"}
        </Button>
      </section>
    );
  }
  const low = user.codesLeft <= 2;
  return (
    <section className={card} aria-labelledby="mfa-title">
      <p className="flex items-center gap-2 text-sm font-bold text-accent-text">
        <ShieldCheck className="size-5" aria-hidden /> Включен
      </p>
      <h2 id="mfa-title" className="heading mt-2 text-2xl">
        Двуфакторен вход
      </h2>
      <p className="mt-2 text-muted">При вход искаме код от приложението на телефона ти.</p>
      <p className={`mt-4 flex items-center gap-2 text-sm font-bold ${low ? "text-hot" : ""}`} role={low ? "alert" : undefined}>
        {low && <AlertTriangle className="size-4" aria-hidden />}
        Резервни кодове: остават {user.codesLeft} от 10.{low ? " Създай нови, преди да свършат." : ""}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => onManage({ step: "regenerate" })}>
          Нови резервни кодове
        </Button>
        <Button variant="outline" onClick={() => onManage({ step: "replace" })}>
          Смени телефона
        </Button>
        {!user.mfaRequired && (
          <Button variant="outline" onClick={() => onManage({ step: "disable" })}>
            Изключи
          </Button>
        )}
      </div>
    </section>
  );
}

function SetupStep({ setup, onDone, onCancel }: { setup: Setup; onDone: (codes: string[]) => void; onCancel: () => void }) {
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  useEffect(() => {
    QRCode.toDataURL(setup.uri, { margin: 1, width: 220, errorCorrectionLevel: "M" }).then(setQr, () => setQr(""));
  }, [setup.uri]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const r = await confirmTwoFactorSetup(setup.factorId, code).catch(() => ({ ok: false as const, message: FAILED }));
    setPending(false);
    if (r.ok) onDone(r.codes);
    else {
      setError(r.message);
      setCode("");
    }
  }

  return (
    <section className={card} aria-labelledby="setup-title">
      <h2 id="setup-title" className="heading text-2xl">
        Настрой приложението
      </h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-muted">
        <li>Отвори приложението за удостоверяване и добави нов профил.</li>
        <li>Сканирай кода или въведи ключа ръчно. На телефона можеш да натиснеш „Отвори в приложението“.</li>
        <li>Въведи 6-цифрения код, който приложението показва.</li>
      </ol>
      <div className="mt-6 grid items-start gap-6 sm:grid-cols-[220px_minmax(0,1fr)]">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element -- a generated data URL
          <img src={qr} alt="QR код за приложението за удостоверяване" width={220} height={220} className="rounded-xl bg-white p-2" />
        ) : (
          <div className="grid size-[220px] place-items-center rounded-xl bg-white/10 text-sm text-muted">QR кодът се зарежда…</div>
        )}
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Ключ за ръчно въвеждане</p>
          <p className="break-all font-mono text-lg" data-testid="totp-secret">
            {formatSecret(setup.secret)}
          </p>
          <CopyButton text={setup.secret.replace(/\s/g, "")} label="Копирай ключа" />
          <p>
            <a href={setup.uri} className="font-bold text-accent-text hover:underline">
              Отвори в приложението
            </a>
          </p>
        </div>
      </div>
      <form onSubmit={submit} className="mt-6 max-w-sm space-y-4" noValidate>
        <CodeInput id="setup-code" label="Код от приложението" value={code} onChange={setCode} error={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending || !code.trim()}>
            {pending ? "Проверяваме…" : "Включи"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Отказ
          </Button>
        </div>
      </form>
    </section>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 text-sm font-bold text-accent-text hover:underline"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false))}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? "Копирано" : label}
    </button>
  );
}

function RecoveryCodes({ codes, email, onDone }: { codes: string[]; email: string; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const text = `Малц & Хмел – резервни кодове за ${email}\nВсеки код работи веднъж. Пази ги на сигурно място.\n\n${codes.join("\n")}\n`;
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "malt-i-hmel-rezervni-kodove.txt" });
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className={card} aria-labelledby="codes-title">
      <p className="flex items-center gap-2 text-sm font-bold text-accent-text">
        <ShieldCheck className="size-5" aria-hidden /> Двуфакторният вход е включен
      </p>
      <h2 id="codes-title" className="heading mt-2 text-2xl">
        Запази резервните кодове
      </h2>
      <p className="mt-2 text-muted">
        Ако загубиш телефона, влизаш с един от тези кодове. Показваме ги само сега. Всеки работи веднъж.
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-2 font-mono text-base sm:max-w-md" data-testid="recovery-codes">
        {codes.map((c) => (
          <li key={c} className="rounded-lg bg-bg px-3 py-2 text-center">
            {c}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-4">
        <CopyButton text={codes.join("\n")} label="Копирай" />
        <button type="button" onClick={download} className="inline-flex items-center gap-2 text-sm font-bold text-accent-text hover:underline">
          <Download className="size-4" aria-hidden /> Изтегли .txt
        </button>
      </div>
      <label className="mt-6 flex items-center gap-3 text-sm font-bold">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />
        Запазих кодовете на сигурно място
      </label>
      <Button className="mt-5" disabled={!saved} onClick={onDone}>
        Готово
      </Button>
    </section>
  );
}

type CodesAction = (password: string, code: string) => Promise<{ ok: true; codes: string[] } | { ok: false; message: string; field?: "code" | "password" }>;

function ConfirmWithCode({
  title,
  text,
  submitLabel,
  danger = false,
  action,
  onDone,
  onCancel,
}: {
  title: string;
  text: string;
  submitLabel: string;
  danger?: boolean;
  action: CodesAction;
  onDone: (codes?: string[]) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ password?: string; code?: string; form?: string }>({});
  const [pending, setPending] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    if (!password) return setErrors({ password: "Въведи паролата си." });
    setPending(true);
    setErrors({});
    const r = await action(password, code).catch(() => ({ ok: false as const, message: FAILED, field: undefined }));
    setPending(false);
    if (r.ok) return onDone(r.codes);
    setErrors(r.field ? { [r.field]: r.message } : { form: r.message });
    if (r.field === "code") setCode("");
  }
  return (
    <section className={card} aria-labelledby="confirm-title">
      <h2 id="confirm-title" className="heading text-2xl">
        {title}
      </h2>
      <p className="mt-2 text-muted">{text}</p>
      <form onSubmit={submit} className="mt-5 max-w-sm space-y-4" noValidate>
        <PasswordField id="confirm-password" name="password" label="Парола" autoComplete="current-password" error={errors.password} />
        <CodeInput id="confirm-code" label="Код от приложението" value={code} onChange={setCode} error={errors.code} />
        {errors.form && (
          <p role="alert" className="text-sm font-bold text-hot">
            {errors.form}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending} className={danger ? "bg-hot" : undefined}>
            {pending ? "Проверяваме…" : submitLabel}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Отказ
          </Button>
        </div>
      </form>
    </section>
  );
}

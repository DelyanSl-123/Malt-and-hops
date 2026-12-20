"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { abandonSignIn, getSecurityStatus, verifySecondFactor } from "@/lib/actions/security";
import { withBasePath } from "@/lib/base-path";
import { Button } from "@/components/ui/button";
import { CodeInput } from "./code-input";

function go(path: string) {
  window.location.assign(withBasePath(path));
}

/** The second sign-in step: a code from the authenticator app, or one recovery code. */
export function TwoFactorStep() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Only a session that passed the password and still needs the code belongs here.
  useEffect(() => {
    getSecurityStatus().then((s) => {
      if (s.kind === "guest") go(`/login/?next=${encodeURIComponent(next)}${s.expired ? `&reason=${s.expired}` : ""}`);
      else if (!s.pending) go(next || "/account/");
      else setReady(true);
    });
  }, [next]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(undefined);
    const r = await verifySecondFactor(code, next).catch(() => ({
      ok: false as const,
      message: "Не успяхме да проверим кода. Опитай пак след малко.",
      restart: false,
    }));
    if (r.ok) {
      go(r.next);
      return;
    }
    setPending(false);
    setCode("");
    setError(r.message);
    if (r.restart) setTimeout(() => go(`/login/?next=${encodeURIComponent(next)}`), 1500);
  }

  async function back() {
    await abandonSignIn();
    go(`/login/${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }

  if (!ready) return <p className="text-muted">Зареждаме…</p>;
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <p className="text-muted">
        {recovery
          ? "Въведи един от резервните кодове, които запази при включването. Всеки код работи само веднъж и изключва приложението, така че после го настрой отново."
          : "Отвори приложението за удостоверяване (Google Authenticator, Microsoft Authenticator, 1Password…) и въведи 6-цифрения код за „Малц & Хмел“."}
      </p>
      <CodeInput
        id="code"
        label={recovery ? "Резервен код" : "Код от приложението"}
        value={code}
        onChange={setCode}
        error={error}
        allowRecovery={recovery}
        autoFocus
      />
      <Button type="submit" disabled={pending || !code.trim()} className="w-full justify-center">
        {pending ? "Проверяваме…" : "Потвърди"}
      </Button>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <button type="button" className="font-bold text-accent-text hover:underline" onClick={() => { setRecovery(!recovery); setError(undefined); setCode(""); }}>
          {recovery ? "Имам код от приложението" : "Нямам телефона: резервен код"}
        </button>
        <button type="button" className="font-bold text-muted hover:text-fg" onClick={back}>
          ← Назад към паролата
        </button>
      </div>
    </form>
  );
}

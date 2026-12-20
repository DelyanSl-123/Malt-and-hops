"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { PASSWORD_MAX, passwordHints } from "@/lib/password-policy";
import { FieldError, Label } from "./fields";

type Props = {
  id: string;
  name: string;
  label: string;
  autoComplete: "new-password" | "current-password";
  error?: string;
  /** Show the live rule list (new passwords only). */
  hints?: { email?: string; name?: string };
  onBlur?: () => void;
  onValue?: (value: string) => void;
};

/** Password input with show/hide toggle and, for new passwords, the rules shown before and while typing. */
export function PasswordField({ id, name, label, autoComplete, error, hints, onBlur, onValue }: Props) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const rulesId = useId();
  const input = useRef<HTMLInputElement>(null);
  // React clears the form after each submit: start the hints over with it.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const clear = () => setValue("");
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  const describedBy = [error ? `${name}-error` : null, hints ? rulesId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <input
          ref={input}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={PASSWORD_MAX * 2}
          spellCheck={false}
          autoCapitalize="off"
          className="field pr-14"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            setValue(e.target.value);
            onValue?.(e.target.value);
          }}
          onBlur={onBlur}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:text-fg"
          aria-label={visible ? "Скрий паролата" : "Покажи паролата"}
          aria-pressed={visible}
          aria-controls={id}
        >
          {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
      {hints && (
        <ul id={rulesId} className="mt-3 space-y-1.5 text-sm" aria-label="Изисквания за паролата">
          {passwordHints(value, hints).map((h) => (
            <li key={h.id} className={`flex items-center gap-2 ${h.ok ? "text-accent-text" : "text-muted"}`}>
              {h.ok ? <Check className="size-4 shrink-0" aria-hidden /> : <X className="size-4 shrink-0 opacity-60" aria-hidden />}
              <span>
                {h.label}
                <span className="sr-only">{h.ok ? ": изпълнено" : ": липсва"}</span>
              </span>
            </li>
          ))}
          <li className="text-muted">Може с интервали и на кирилица: дълга фраза е най-сигурна.</li>
        </ul>
      )}
      <FieldError id={`${name}-error`} message={error} />
    </div>
  );
}

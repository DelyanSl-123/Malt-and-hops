"use client";

import { FieldError, Label } from "@/components/forms/fields";

/** One-time code input: digits keyboard on phones, filled from SMS/password managers, spaces allowed. */
export function CodeInput({
  id,
  label,
  error,
  allowRecovery = false,
  autoFocus = false,
  value,
  onChange,
}: {
  id: string;
  label: string;
  error?: string;
  /** Also accept a recovery code (XXXXX-XXXXX), so letters are allowed. */
  allowRecovery?: boolean;
  autoFocus?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        name="code"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={allowRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- the only field on the code step
        autoFocus={autoFocus}
        maxLength={allowRecovery ? 16 : 9}
        required
        className="field font-mono text-lg tracking-[0.2em]"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

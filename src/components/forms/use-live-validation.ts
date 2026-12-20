"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
import type { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { fieldErrors, formDataToObject, type FieldErrors } from "@/lib/validation";

/**
 * Live checks for a form, with the same zod schema the server uses: a field shows its error
 * once the visitor leaves it (and updates while they fix it); submitting with errors is
 * stopped in the browser and focus goes to the first wrong field. The server checks again.
 */
export function useLiveValidation(schema: z.ZodType, fields: readonly string[], state: FormState) {
  const [live, setLive] = useState<{ for: FormState; touched: Set<string>; errors: FieldErrors }>({
    for: state,
    touched: new Set(),
    errors: {},
  });
  // A new answer from the server starts fresh, so its errors show.
  const current = live.for === state ? live : { for: state, touched: new Set<string>(), errors: {} };

  function check(form: HTMLFormElement): FieldErrors {
    const parsed = schema.safeParse(formDataToObject(new FormData(form), [...fields]));
    return parsed.success ? {} : fieldErrors(parsed.error);
  }

  function touch(form: HTMLFormElement, names: string[]) {
    const touched = new Set(current.touched);
    names.forEach((n) => touched.add(n));
    setLive({ for: state, touched, errors: check(form) });
  }

  return {
    /** Error to show for a field. */
    error(name: string): string | undefined {
      return current.touched.has(name) ? current.errors[name] : state.errors?.[name];
    },
    formProps: {
      noValidate: true,
      onBlur(e: FocusEvent<HTMLFormElement>) {
        const name = (e.target as unknown as HTMLInputElement).name;
        if (name && fields.includes(name)) touch(e.currentTarget, [name]);
      },
      onChange(e: FormEvent<HTMLFormElement>) {
        const name = (e.target as unknown as HTMLInputElement).name;
        if (!name || !fields.includes(name)) return;
        // Re-check what the visitor already saw; the confirmation follows the password.
        const names = [name, ...(name === "password" && current.touched.has("password_confirm") ? ["password_confirm"] : [])];
        if (names.some((n) => current.touched.has(n))) touch(e.currentTarget, names);
      },
      onSubmit(e: FormEvent<HTMLFormElement>) {
        const form = e.currentTarget;
        const errors = check(form);
        const wrong = fields.filter((f) => errors[f]);
        if (wrong.length === 0) return;
        e.preventDefault();
        setLive({ for: state, touched: new Set(fields), errors });
        form.querySelector<HTMLElement>(`[name="${wrong[0]}"]`)?.focus();
      },
    },
  };
}

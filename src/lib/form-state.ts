import type { FieldErrors } from "./validation";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: FieldErrors;
  /** Submitted values, so the form keeps what the visitor typed after an error. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

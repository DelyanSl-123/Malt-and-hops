"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/lib/actions/admin";
import { initialFormState } from "@/lib/form-state";
import type { Settings } from "@/lib/types";
import { Button } from "../ui/button";
import { FieldError, FormMessage, errorProps } from "../forms/fields";

const FIELDS: { name: keyof Settings; label: string; help?: string; textarea?: boolean }[] = [
  { name: "name", label: "Име на бара" },
  { name: "tagline", label: "Слоган (футър)" },
  { name: "address", label: "Адрес" },
  { name: "address_note", label: "Пояснение към адреса", help: "Ориентир, напр. „Двора на ДАП“. Показва се под адреса." },
  { name: "city", label: "Град" },
  { name: "map_query", label: "Търсене в Google Maps", help: "Адрес или име на мястото, както го намира Google Maps." },
  { name: "phone", label: "Телефон" },
  { name: "email", label: "Имейл" },
  { name: "hours", label: "Работно време", help: "Напр. „Вт–Нд 16:00–01:00“" },
  { name: "hours_note", label: "Бележка за работното време", help: "Напр. „Пн почиваме“" },
  {
    name: "opening_hours",
    label: "Работно време за Google",
    help: "Същото време, но в машинен формат: Tu-Su 16:00-01:00. Дни: Mo Tu We Th Fr Sa Su; няколко правила с „;“.",
  },
  { name: "instagram", label: "Instagram (потребителско име)" },
  { name: "facebook_url", label: "Facebook страница", help: "Напр. https://www.facebook.com/malcihmel. Празно = скрито." },
  { name: "google_maps_url", label: "Google Maps профил", help: "Бутон „Сподели“ в Google Maps → https://maps.app.goo.gl/…. Празно = скрито." },
  { name: "founded", label: "Година на отваряне" },
  { name: "hero_video_url", label: "Видео за началната страница", help: "Качи MP4 в Галерия и постави адреса му тук. Празно = снимка." },
  { name: "about", label: "Текст „За нас“", textarea: true },
];

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState(saveSettingsAction, initialFormState);
  const v = state.values ?? {};
  return (
    <form action={action} noValidate className="space-y-6">
      <div className="grid gap-5 rounded-2xl bg-surface p-5 md:grid-cols-2 md:p-7">
        {FIELDS.map((f) => (
          <div key={f.name} className={f.textarea || f.name === "hero_video_url" ? "md:col-span-2" : undefined}>
            <label htmlFor={f.name} className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              {f.label}
            </label>
            {f.textarea ? (
              <textarea id={f.name} name={f.name} rows={5} defaultValue={v[f.name] ?? String(settings[f.name] ?? "")} className="field" {...errorProps(state, f.name)} />
            ) : (
              <input id={f.name} name={f.name} defaultValue={v[f.name] ?? String(settings[f.name] ?? "")} className="field" {...errorProps(state, f.name)} />
            )}
            {f.help && <p className="mt-1.5 text-xs text-muted">{f.help}</p>}
            <FieldError id={`${f.name}-error`} message={state.errors?.[f.name]} />
          </div>
        ))}
      </div>
      <FormMessage state={state} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Запазваме…" : "Запази"}
        </Button>
        {state.status === "success" && <p role="status" className="text-sm font-bold text-emerald-500">✓ {state.message}</p>}
      </div>
    </form>
  );
}

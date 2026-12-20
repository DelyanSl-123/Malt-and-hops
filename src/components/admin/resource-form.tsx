"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveResourceAction } from "@/lib/actions/admin";
import { initialFormState } from "@/lib/form-state";
import { withBasePath } from "@/lib/base-path";
import { RESOURCES, type Field, type ResourceKey } from "@/lib/admin/resources";
import { Button, buttonClass } from "../ui/button";
import { cn } from "../ui/cn";
import { FieldError, FormMessage, errorProps } from "../forms/fields";

function MediaField({ field, value, error }: { field: Field; value: string; error?: string }) {
  const [url, setUrl] = useState(value);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? url;
  const isVideo = /\.(mp4|webm)(\?|$)/i.test(shown) || shown.startsWith("data:video/");
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="grid size-32 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-xs text-muted">
        {shown ? (
          isVideo ? (
            <video src={withBasePath(shown)} className="size-full object-cover" muted />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={withBasePath(shown)} alt="" className="size-full object-cover" />
          )
        ) : (
          "Няма файл"
        )}
      </div>
      <div className="flex-1 space-y-2">
        <input
          type="file"
          name={`${field.name}__file`}
          accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-accent file:px-4 file:py-2 file:text-xs file:font-extrabold file:uppercase file:text-on-accent"
        />
        <input
          name={field.name}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="/images/… или адрес от Supabase Storage"
          className="field py-2 text-sm"
          aria-label={`${field.label} – адрес`}
          aria-invalid={error ? true : undefined}
        />
      </div>
    </div>
  );
}

export function ResourceForm({
  resource,
  id,
  initial,
  breweries,
}: {
  resource: ResourceKey;
  id: string | null;
  initial: Record<string, string>;
  breweries: { id: string; name: string }[];
}) {
  const cfg = RESOURCES[resource];
  const [state, action, pending] = useActionState(saveResourceAction.bind(null, resource, id), initialFormState);
  const v = { ...initial, ...(state.values ?? {}) };

  const control = (f: Field) => {
    const common = { id: f.name, name: f.name, ...errorProps(state, f.name) };
    switch (f.type) {
      case "textarea":
        return <textarea {...common} rows={4} maxLength={f.maxLength} defaultValue={v[f.name]} className="field resize-y" />;
      case "number":
        return <input {...common} type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step ?? "any"} defaultValue={v[f.name]} className="field" />;
      case "boolean":
        return (
          <label className="flex cursor-pointer items-center gap-3 font-bold">
            <input type="checkbox" name={f.name} defaultChecked={v[f.name] === "on"} className="size-5 accent-[var(--accent)]" />
            {f.label}
          </label>
        );
      case "select":
        return (
          <select {...common} defaultValue={v[f.name]} className="field">
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        );
      case "brewery":
        return (
          <select {...common} defaultValue={v[f.name]} className="field">
            <option value="">Избери…</option>
            {breweries.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        );
      case "datetime":
        return <input {...common} type="datetime-local" defaultValue={v[f.name]} className="field" />;
      case "date":
        return <input {...common} type="date" defaultValue={v[f.name]} className="field" />;
      case "image":
        return <MediaField field={f} value={v[f.name] ?? ""} error={state.errors?.[f.name]} />;
      default:
        return <input {...common} type="text" maxLength={f.maxLength} defaultValue={v[f.name]} className="field" />;
    }
  };

  return (
    <form action={action} noValidate className="space-y-6">
      <div className="grid gap-5 rounded-2xl bg-surface p-5 md:grid-cols-2 md:p-7">
        {cfg.fields.map((f) => (
          <div key={f.name} className={cn((f.wide || f.type === "textarea" || f.type === "image") && "md:col-span-2")}>
            {f.type !== "boolean" && (
              <label htmlFor={f.name} className="mb-2 block text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                {f.label}
                {f.required && <span className="text-hot"> *</span>}
              </label>
            )}
            {control(f)}
            {f.help && <p className="mt-1.5 text-xs text-muted">{f.help}</p>}
            <FieldError id={`${f.name}-error`} message={state.errors?.[f.name]} />
          </div>
        ))}
      </div>
      <FormMessage state={state} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Запазваме…" : id ? "Запази промените" : `Добави ${cfg.singular}`}
        </Button>
        <Link href={`/admin/${resource}`} className={buttonClass("outline")}>
          Отказ
        </Link>
      </div>
    </form>
  );
}

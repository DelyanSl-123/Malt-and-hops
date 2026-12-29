"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { submitKegRequest } from "@/lib/actions/public";
import { initialFormState } from "@/lib/form-state";
import { formatPrice } from "@/lib/format";
import type { KegPackage } from "@/lib/types";
import { KEG_MAX_DAYS_AHEAD, KEG_MIN_NOTICE_DAYS, MAX_KEGS_PER_REQUEST, addDays } from "@/lib/validation";
import { Button } from "../ui/button";
import { cn } from "../ui/cn";
import { FieldError, FormMessage, Honeypot, Label, SuccessPanel, errorProps, useMyContact, useSofiaToday } from "./fields";

export function KegForm({ packages, beerNames }: { packages: KegPackage[]; beerNames: string[] }) {
  const [state, action, pending] = useActionState(submitKegRequest, initialFormState);
  const today = useSofiaToday();
  const me = useMyContact();
  const v = state.values ?? {};
  const [packageId, setPackageId] = useState(v.package_id ?? packages[1]?.id ?? packages[0]?.id ?? "");
  const [quantity, setQuantity] = useState(Number(v.quantity) || 1);
  const [delivery, setDelivery] = useState(v.delivery === "on");

  if (state.status === "success") {
    return <SuccessPanel title="Наздраве, заявката е при нас!" message={state.message} />;
  }

  const selected = packages.find((p) => p.id === packageId);
  const total = selected ? selected.price_eur * quantity : 0;
  const deposit = selected ? selected.deposit_eur * quantity : 0;

  return (
    <form action={action} noValidate className="relative space-y-7">
      <Honeypot />
      <fieldset>
        <legend className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Избери кег</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {packages.map((p) => (
            <label
              key={p.id}
              className={cn(
                "relative cursor-pointer rounded-[var(--radius-card)] border-2 p-4 transition",
                packageId === p.id ? "border-accent bg-surface-2" : "border-line bg-surface hover:border-accent/50",
              )}
            >
              <input type="radio" name="package_id" value={p.id} checked={packageId === p.id} onChange={() => setPackageId(p.id)} className="sr-only" />
              <span className="font-display text-3xl font-black">{p.volume_l} л</span>
              <span className="mt-1 block text-sm font-bold">{p.name}</span>
              <span className="block text-sm text-muted">~{p.servings} халби по 0,5 л</span>
              <span className="mt-3 block font-display text-xl font-bold text-accent-text">{formatPrice(p.price_eur)}</span>
            </label>
          ))}
        </div>
        <FieldError id="package_id-error" message={state.errors?.package_id} />
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="quantity">Брой кегове</Label>
          <select id="quantity" name="quantity" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="field">
            {Array.from({ length: MAX_KEGS_PER_REQUEST }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <FieldError id="quantity-error" message={state.errors?.quantity} />
        </div>
        <div>
          <Label htmlFor="event_date">Дата на партито</Label>
          <input
            id="event_date"
            name="event_date"
            type="date"
            required
            defaultValue={v.event_date}
            min={today ? addDays(today, KEG_MIN_NOTICE_DAYS) : undefined}
            max={today ? addDays(today, KEG_MAX_DAYS_AHEAD) : undefined}
            className="field"
            {...errorProps(state, "event_date")}
          />
          <FieldError id="event_date-error" message={state.errors?.event_date} />
        </div>
      </div>

      <div>
        <Label htmlFor="beer_preference">Каква бира? (по желание)</Label>
        <input id="beer_preference" name="beer_preference" list="beer-names" defaultValue={v.beer_preference} placeholder="Напр. Златен час или „нещо светло и леко“" className="field" />
        <datalist id="beer-names">
          {beerNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>

      <div className="space-y-3">
        <label className="flex cursor-pointer items-center gap-3 text-[15px] font-bold">
          <input type="checkbox" name="delivery" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} className="size-5 cursor-pointer accent-[var(--accent)]" />
          Искам доставка и монтаж (иначе взимаш от бара)
        </label>
        {delivery && (
          <div>
            <Label htmlFor="address">Адрес за доставка</Label>
            <input id="address" name="address" autoComplete="street-address" defaultValue={v.address} placeholder="Силистра, ул. …" className="field" {...errorProps(state, "address")} />
            <FieldError id="address-error" message={state.errors?.address} />
          </div>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="keg-name">Име</Label>
          <input key={me ? "me-name" : "name"} id="keg-name" name="name" autoComplete="name" required defaultValue={v.name ?? me?.name} placeholder="Иван Петров" className="field" {...errorProps(state, "name")} />
          <FieldError id="name-error" message={state.errors?.name} />
        </div>
        <div>
          <Label htmlFor="keg-phone">Телефон</Label>
          <input key={me ? "me-phone" : "phone"} id="keg-phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone ?? me?.phone} placeholder="+359 88 123 4567" className="field" {...errorProps(state, "phone")} />
          <FieldError id="phone-error" message={state.errors?.phone} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="keg-email">Имейл (по желание)</Label>
          <input key={me ? "me-email" : "email"} id="keg-email" name="email" type="email" autoComplete="email" defaultValue={v.email ?? me?.email} placeholder="ti@primer.bg" className="field" {...errorProps(state, "email")} />
          <FieldError id="email-error" message={state.errors?.email} />
        </div>
        <div>
          <Label htmlFor="keg-note">Бележка (по желание)</Label>
          <input id="keg-note" name="note" defaultValue={v.note} placeholder="Брой гости, час на доставка…" className="field" />
        </div>
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" name="adult" defaultChecked={v.adult === "on"} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--accent)]" {...errorProps(state, "adult")} />
          Потвърждавам, че съм над 18 г. и бирата няма да се сервира на непълнолетни.
        </label>
        <FieldError id="adult-error" message={state.errors?.adult} />
      </div>

      {selected && (
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-[var(--radius-card)] bg-surface-2 p-5" aria-live="polite">
          <div>
            <p className="text-sm text-muted">Ориентировъчна цена</p>
            <p className="font-display text-3xl font-black text-accent-text">{formatPrice(total)}</p>
          </div>
          <p className="text-sm text-muted">+ връщаем депозит {formatPrice(deposit)} за оборудването</p>
        </div>
      )}

      <FormMessage state={state} />

      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" size="lg" arrow disabled={pending}>
          {pending ? "Изпращаме…" : "Заяви кег"}
        </Button>
        <p className="max-w-sm text-xs text-muted">
          Плащане при получаване. Ще ти се обадим да потвърдим.{" "}
          <Link href="/terms" className="underline">
            Общи условия
          </Link>
          {" · "}
          <Link href="/privacy" className="underline">
            Поверителност
          </Link>
        </p>
      </div>
    </form>
  );
}

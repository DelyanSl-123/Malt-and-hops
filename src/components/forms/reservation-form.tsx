"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Minus, Phone, Plus, Users } from "lucide-react";
import { submitReservation } from "@/lib/actions/public";
import { initialFormState } from "@/lib/form-state";
import { isBookableSlot, isOpenOn } from "@/lib/business";
import { guestsLabel, sofiaParts } from "@/lib/format";
import type { BarEvent } from "@/lib/types";
import { MAX_GUESTS_ONLINE, RESERVATION_DAYS_AHEAD, RESERVATION_TIMES, addDays } from "@/lib/validation";
import { Button } from "../ui/button";
import { chipClass } from "../ui/chip";
import { FieldError, FormMessage, Honeypot, Label, SuccessPanel, errorProps, useMyContact, useSofiaNow } from "./fields";

const WEEKDAYS = ["НД", "ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ"];

function dayLabel(date: string, today: string) {
  if (date === today) return "Днес";
  if (date === addDays(today, 1)) return "Утре";
  const d = new Date(`${date}T12:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
}

export function ReservationForm({
  events,
  phone,
  openingHours,
}: {
  events: BarEvent[];
  phone: string;
  /** Admin "Работно време", e.g. `Tu-Su 16:00-01:00`: closed days and hours are inactive. */
  openingHours: string;
}) {
  const [state, action, pending] = useActionState(submitReservation, initialFormState);
  const params = useSearchParams();
  const now = useSofiaNow();
  const today = now?.today ?? null;
  const me = useMyContact();
  const eventParam = params.get("event") ?? "";
  const preselected = events.find((e) => e.id === eventParam);

  const v = state.values ?? {};
  const [date, setDate] = useState<string>(v.date ?? (preselected ? sofiaParts(preselected.starts_at).dateKey : ""));
  const [time, setTime] = useState<string>(v.time ?? "19:00");
  const [guests, setGuests] = useState<number>(Number(v.guests) || 2);
  const [eventId, setEventId] = useState<string>(v.event_id ?? preselected?.id ?? "");
  const [customDate, setCustomDate] = useState(false);

  if (state.status === "success") {
    return (
      <SuccessPanel
        title="Масата е заявена!"
        message={state.message}
        action={
          <Link href="/beers" className="font-bold text-accent-text underline underline-offset-4">
            Разгледай менюто, докато чакаш
          </Link>
        }
      />
    );
  }

  const bookable = (d: string, t: string) => !!now && isBookableSlot(d, t, openingHours, now);
  const hasFreeTime = (d: string) => RESERVATION_TIMES.some((t) => bookable(d, t));
  const quickDays = today
    ? Array.from({ length: 5 }, (_, i) => addDays(today, i))
    : [];
  // First day with a free time; look past the quick days when the bar is closed on all of them.
  const firstFreeDay = today
    ? Array.from({ length: RESERVATION_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i)).find(hasFreeTime) ?? ""
    : "";
  const effectiveDate = date || firstFreeDay;
  const dateClosed = !!effectiveDate && !isOpenOn(effectiveDate, openingHours);
  // Keep the chosen time while it is free; otherwise move to the first free time of that day.
  const effectiveTime = !now || bookable(effectiveDate, time)
    ? time
    : RESERVATION_TIMES.find((t) => bookable(effectiveDate, t)) ?? "";

  return (
    <form action={action} noValidate className="relative space-y-7">
      <Honeypot />
      <input type="hidden" name="date" value={effectiveDate} />
      <input type="hidden" name="time" value={effectiveTime} />
      <input type="hidden" name="guests" value={guests} />

      <fieldset>
        <legend className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Кога?</legend>
        <div className="flex flex-wrap gap-2">
          {quickDays.map((d) => (
            <button
              key={d}
              type="button"
              disabled={!hasFreeTime(d)}
              title={hasFreeTime(d) ? undefined : isOpenOn(d, openingHours) ? "Няма свободни часове" : "Почивен ден"}
              aria-pressed={!customDate && effectiveDate === d}
              onClick={() => {
                setCustomDate(false);
                setDate(d);
              }}
              className={chipClass(!customDate && effectiveDate === d, "h-10")}
            >
              {dayLabel(d, today!)}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={customDate || (!!today && !quickDays.includes(effectiveDate))}
            onClick={() => setCustomDate(true)}
            className={chipClass(customDate || (!!today && !!effectiveDate && !quickDays.includes(effectiveDate)), "h-10")}
          >
            📅 Друга
          </button>
        </div>
        {(customDate || !today) && (
          <input
            type="date"
            aria-label="Дата"
            className="field mt-3 max-w-xs"
            min={today ?? undefined}
            max={today ? addDays(today, RESERVATION_DAYS_AHEAD) : undefined}
            value={effectiveDate}
            onChange={(e) => setDate(e.target.value)}
          />
        )}
        {dateClosed && (
          <p className="mt-2 text-sm font-bold text-hot" role="status">
            В този ден не работим. Избери друг ден.
          </p>
        )}
        <FieldError id="date-error" message={state.errors?.date} />
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Час</legend>
        <div className="flex flex-wrap gap-2">
          {RESERVATION_TIMES.map((t) => (
            <button
              key={t}
              type="button"
              disabled={!!now && !bookable(effectiveDate, t)}
              aria-pressed={effectiveTime === t}
              onClick={() => setTime(t)}
              className={chipClass(effectiveTime === t, "h-10")}
            >
              {t}
            </button>
          ))}
        </div>
        <FieldError id="time-error" message={state.errors?.time} />
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Колко сте?</legend>
        <div className="flex w-full max-w-[360px] items-center justify-between rounded-full bg-surface p-2">
          <button
            type="button"
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            disabled={guests <= 1}
            className="grid size-12 place-items-center rounded-full bg-surface-2 transition hover:brightness-110 disabled:opacity-40"
            aria-label="По-малко гости"
          >
            <Minus className="size-5" aria-hidden />
          </button>
          <p className="flex items-center gap-2 font-display text-xl font-bold" aria-live="polite">
            <Users className="size-5 text-accent" aria-hidden /> {guestsLabel(guests)}
          </p>
          <button
            type="button"
            onClick={() => setGuests((g) => Math.min(MAX_GUESTS_ONLINE, g + 1))}
            disabled={guests >= MAX_GUESTS_ONLINE}
            className="grid size-12 place-items-center rounded-full bg-accent text-on-accent transition hover:brightness-110 disabled:opacity-40"
            aria-label="Повече гости"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Над {MAX_GUESTS_ONLINE} души?{" "}
          <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-bold text-accent-text underline underline-offset-4">
            Обади се
          </a>
          .
        </p>
        <FieldError id="guests-error" message={state.errors?.guests} />
      </fieldset>

      {events.length > 0 && (
        <div>
          <Label htmlFor="event_id">За събитие (по желание)</Label>
          <select id="event_id" name="event_id" value={eventId} onChange={(e) => setEventId(e.target.value)} className="field">
            <option value="">Обикновена вечер</option>
            {events.map((e) => {
              const p = sofiaParts(e.starts_at);
              return (
                <option key={e.id} value={e.id}>
                  {e.title} – {p.day} {p.monthShort}, {p.time}
                </option>
              );
            })}
          </select>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Име</Label>
          <input key={me ? "me-name" : "name"} id="name" name="name" autoComplete="name" required defaultValue={v.name ?? me?.name} placeholder="Иван Петров" className="field" {...errorProps(state, "name")} />
          <FieldError id="name-error" message={state.errors?.name} />
        </div>
        <div>
          <Label htmlFor="phone">Телефон</Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-accent" aria-hidden />
            <input key={me ? "me-phone" : "phone"} id="phone" name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone ?? me?.phone} placeholder="+359 88 123 4567" className="field pl-12" {...errorProps(state, "phone")} />
          </div>
          <FieldError id="phone-error" message={state.errors?.phone} />
        </div>
      </div>

      <div>
        <Label htmlFor="email">Имейл (по желание)</Label>
        <input key={me ? "me-email" : "email"} id="email" name="email" type="email" autoComplete="email" defaultValue={v.email ?? me?.email} placeholder="ti@primer.bg" className="field" {...errorProps(state, "email")} />
        <FieldError id="email-error" message={state.errors?.email} />
      </div>

      <div>
        <Label htmlFor="note">Бележка (по желание)</Label>
        <textarea id="note" name="note" rows={2} maxLength={500} defaultValue={v.note} placeholder="Рожден ден, маса до прозореца…" className="field resize-y" {...errorProps(state, "note")} />
        <FieldError id="note-error" message={state.errors?.note} />
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" name="adults" defaultChecked={v.adults === "on"} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--accent)]" {...errorProps(state, "adults")} />
          Потвърждавам, че всички гости са над 18 г.
        </label>
        <FieldError id="adults-error" message={state.errors?.adults} />
      </div>

      <FormMessage state={state} />

      <div className="flex flex-wrap items-center gap-5">
        <Button type="submit" size="lg" arrow disabled={pending || !effectiveDate}>
          {pending ? "Изпращаме…" : "Резервирай"}
        </Button>
        <p className="max-w-sm text-xs text-muted">
          Ползваме данните ти само за тази резервация.{" "}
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

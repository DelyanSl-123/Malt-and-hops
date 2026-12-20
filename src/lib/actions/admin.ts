"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { assertArea } from "../auth";
import { TAGS } from "../data";
import type { FormState } from "../form-state";
import { canDelete, type Role } from "../roles";
import { fieldErrors } from "../validation";
import { RESOURCES, isResourceKey, type ResourceKey } from "../admin/resources";
import { buildSchema } from "../admin/schema";
import * as repo from "../admin/repo";
import { kegStatus, reservationStatus, roleSchema, settingsSchema } from "../admin/action-schemas";

function invalidate(tags: string[]) {
  for (const t of tags) updateTag(t);
}

function message(e: unknown) {
  return e instanceof Error ? e.message : "Нещо се обърка.";
}

export async function saveResourceAction(key: ResourceKey, id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  if (!isResourceKey(key)) return { status: "error", message: "Непознат раздел." };
  const cfg = RESOURCES[key];
  await assertArea(cfg.area);

  const raw: Record<string, string> = {};
  for (const f of cfg.fields) {
    const v = fd.get(f.name);
    raw[f.name] = typeof v === "string" ? v : "";
  }
  try {
    for (const f of cfg.fields.filter((x) => x.type === "image")) {
      const file = fd.get(`${f.name}__file`);
      if (file instanceof File && file.size > 0) raw[f.name] = await repo.uploadMedia(key, file);
    }
  } catch (e) {
    const field = cfg.fields.find((x) => x.type === "image")?.name ?? "form";
    return { status: "error", message: message(e), errors: { [field]: message(e) }, values: raw };
  }

  const parsed = buildSchema(cfg.fields).safeParse(raw);
  if (!parsed.success) {
    return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values: raw };
  }
  try {
    await repo.saveResource(key, id, parsed.data);
  } catch (e) {
    return { status: "error", message: message(e), values: raw };
  }
  invalidate(cfg.tags.map((t) => TAGS[t]));
  redirect(`/admin/${key}?saved=1`);
}

export async function deleteResourceAction(key: ResourceKey, id: string): Promise<{ ok: boolean; message?: string }> {
  if (!isResourceKey(key)) return { ok: false, message: "Непознат раздел." };
  const cfg = RESOURCES[key];
  const user = await assertArea(cfg.area);
  if (!canDelete(user.role)) return { ok: false, message: "Само админ може да трие." };
  try {
    await repo.deleteResource(key, id);
  } catch (e) {
    return { ok: false, message: message(e) };
  }
  invalidate(cfg.tags.map((t) => TAGS[t]));
  return { ok: true };
}

export async function setReservationStatusAction(id: string, status: string) {
  await assertArea("reservations");
  await repo.setReservationStatus(id, reservationStatus.parse(status));
  updateTag("admin");
}

export async function deleteReservationAction(id: string): Promise<{ ok: boolean; message?: string }> {
  const user = await assertArea("reservations");
  if (!canDelete(user.role)) return { ok: false, message: "Само админ може да трие." };
  await repo.deleteReservation(id);
  updateTag("admin");
  return { ok: true };
}

export async function setKegStatusAction(id: string, status: string) {
  await assertArea("kegRequests");
  await repo.setKegRequestStatus(id, kegStatus.parse(status));
  updateTag("admin");
}

export async function setMessageHandledAction(id: string, handled: boolean) {
  await assertArea("messages");
  await repo.setMessageHandled(id, handled);
  updateTag("admin");
}

export async function setUserRoleAction(id: string, newRole: string): Promise<{ ok: boolean; message?: string }> {
  const user = await assertArea("users");
  try {
    await repo.setUserRole(user.id, id, roleSchema.parse(newRole) as Role);
  } catch (e) {
    return { ok: false, message: message(e) };
  }
  updateTag("admin");
  return { ok: true };
}

export async function saveSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await assertArea("settings");
  const raw = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values: raw };
  try {
    await repo.saveSettings(parsed.data);
  } catch (e) {
    return { status: "error", message: message(e), values: raw };
  }
  invalidate([TAGS.settings, TAGS.instagram]);
  return { status: "success", message: "Запазено. Сайтът вече показва новите данни." };
}

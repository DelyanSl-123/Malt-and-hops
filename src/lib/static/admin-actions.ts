// Browser-side stand-in for src/lib/actions/admin.ts, used only in the static GitHub Pages
// demo (scripts/prepare-static-export.mjs copies it over that file). Same function names and
// return shapes, so the admin forms and buttons do not change. Imports use the @/ alias: this
// file is copied to another folder for the static build.
//
// The role checks here only keep the screens honest; the database enforces the same rules
// with Row Level Security (and set_user_role/admin_list_users check the caller's role).
import { kegStatus, reservationStatus, roleSchema, settingsSchema } from "@/lib/admin/action-schemas";
import { checkMediaFile } from "@/lib/admin/db-repo";
import { RESOURCES, isResourceKey, type ResourceKey } from "@/lib/admin/resources";
import { buildSchema } from "@/lib/admin/schema";
import { withBasePath } from "@/lib/base-path";
import type { FormState } from "@/lib/form-state";
import { can, canDelete, type Area, type Role } from "@/lib/roles";
import { fieldErrors } from "@/lib/validation";
import { adminRepo, notifyAdminChanged } from "@/lib/static/admin-repo";
import { currentBrowserUser } from "@/lib/static/browser-client";

const NO_RIGHTS = "Нямаш права за това действие.";

async function assertArea(area: Area) {
  const user = await currentBrowserUser();
  if (!user || !can(user.role, area)) throw new Error(NO_RIGHTS);
  return user;
}

function message(e: unknown) {
  return e instanceof Error ? e.message : "Нещо се обърка.";
}

/** Never resolves: the page is navigating away and the form should keep showing "pending". */
const navigating = () => new Promise<FormState>(() => {});

export async function saveResourceAction(key: ResourceKey, id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  if (!isResourceKey(key)) return { status: "error", message: "Непознат раздел." };
  const cfg = RESOURCES[key];
  try {
    await assertArea(cfg.area);
  } catch (e) {
    return { status: "error", message: message(e) };
  }

  const raw: Record<string, string> = {};
  for (const f of cfg.fields) {
    const v = fd.get(f.name);
    raw[f.name] = typeof v === "string" ? v : "";
  }
  try {
    for (const f of cfg.fields.filter((x) => x.type === "image")) {
      const file = fd.get(`${f.name}__file`);
      if (file instanceof File && file.size > 0) {
        checkMediaFile(file);
        raw[f.name] = await adminRepo().uploadMedia(key, file);
      }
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
    await adminRepo().saveResource(key, id, parsed.data);
  } catch (e) {
    return { status: "error", message: message(e), values: raw };
  }
  window.location.assign(withBasePath(`/admin/${key}/?saved=1`));
  return navigating();
}

export async function deleteResourceAction(key: ResourceKey, id: string): Promise<{ ok: boolean; message?: string }> {
  if (!isResourceKey(key)) return { ok: false, message: "Непознат раздел." };
  try {
    const user = await assertArea(RESOURCES[key].area);
    if (!canDelete(user.role)) return { ok: false, message: "Само админ може да трие." };
    await adminRepo().deleteResource(key, id);
  } catch (e) {
    return { ok: false, message: message(e) };
  }
  notifyAdminChanged();
  return { ok: true };
}

export async function setReservationStatusAction(id: string, status: string) {
  await assertArea("reservations");
  await adminRepo().setReservationStatus(id, reservationStatus.parse(status));
  notifyAdminChanged();
}

export async function deleteReservationAction(id: string): Promise<{ ok: boolean; message?: string }> {
  try {
    const user = await assertArea("reservations");
    if (!canDelete(user.role)) return { ok: false, message: "Само админ може да трие." };
    await adminRepo().deleteReservation(id);
  } catch (e) {
    return { ok: false, message: message(e) };
  }
  notifyAdminChanged();
  return { ok: true };
}

export async function setKegStatusAction(id: string, status: string) {
  await assertArea("kegRequests");
  await adminRepo().setKegRequestStatus(id, kegStatus.parse(status));
  notifyAdminChanged();
}

export async function setMessageHandledAction(id: string, handled: boolean) {
  await assertArea("messages");
  await adminRepo().setMessageHandled(id, handled);
  notifyAdminChanged();
}

export async function setUserRoleAction(id: string, newRole: string): Promise<{ ok: boolean; message?: string }> {
  try {
    const user = await assertArea("users");
    const role = roleSchema.parse(newRole) as Role;
    if (user.id === id && role !== "admin") return { ok: false, message: "Не можеш да махнеш собствените си админ права." };
    await adminRepo().setUserRole(id, role);
  } catch (e) {
    return { ok: false, message: message(e) };
  }
  notifyAdminChanged();
  return { ok: true };
}

export async function saveSettingsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  try {
    await assertArea("settings");
  } catch (e) {
    return { status: "error", message: message(e), values: raw };
  }
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", message: "Провери полетата в червено.", errors: fieldErrors(parsed.error), values: raw };
  try {
    await adminRepo().saveSettings(parsed.data);
  } catch (e) {
    return { status: "error", message: message(e), values: raw };
  }
  return { status: "success", message: "Запазено в базата. Демото ще го покаже след следващото обновяване (всяка сутрин)." };
}

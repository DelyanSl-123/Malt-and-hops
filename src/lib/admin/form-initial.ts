import { isoToSofiaLocal } from "./schema";
import type { ResourceConfig } from "./resources";

const DEFAULTS: Record<string, string> = {
  available: "on",
  on_tap: "on",
  published: "on",
  active: "on",
  volume_ml: "400",
  sort: "0",
  kind: "photo",
  category: "bar",
  source: "facebook",
};

/** Form values for a record (or the defaults for a new one) and the page title. */
export function resourceFormInitial(cfg: ResourceConfig, row: Record<string, unknown> | null) {
  const initial: Record<string, string> = {};
  for (const f of cfg.fields) {
    const v = row?.[f.name];
    if (row == null) initial[f.name] = DEFAULTS[f.name] ?? "";
    else if (f.type === "boolean") initial[f.name] = v ? "on" : "";
    else if (f.type === "tags") initial[f.name] = Array.isArray(v) ? v.join(", ") : "";
    else if (f.type === "datetime") initial[f.name] = v ? isoToSofiaLocal(String(v)) : "";
    else initial[f.name] = v == null ? "" : String(v);
  }
  const title = row == null ? `Нов запис: ${cfg.singular}` : String(row.name ?? row.title ?? row.author ?? row.alt ?? cfg.singular);
  return { initial, title };
}

/** "Party 30 л" labels of the keg packages, by id. */
export function packageLabels(packages: Record<string, unknown>[]): Record<string, string> {
  return Object.fromEntries(packages.map((p) => [String(p.id), `${p.name} ${p.volume_l} л`]));
}

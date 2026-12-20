"use client";

import { useEffect, useState } from "react";
import { onAdminChanged } from "@/lib/static/admin-repo";

export type AdminData<T> = { data: T | null; error: string | null };

/**
 * Static demo only: loads admin data in the browser and loads it again after every change
 * made in the panel (see notifyAdminChanged). `key` changes reload it too (e.g. another id).
 */
export function useAdminData<T>(load: () => Promise<T>, key = ""): AdminData<T> {
  const [state, setState] = useState<AdminData<T>>({ data: null, error: null });
  useEffect(() => {
    let alive = true;
    const run = () =>
      load()
        .then((data) => alive && setState({ data, error: null }))
        .catch((e: unknown) => alive && setState((s) => ({ data: s.data, error: e instanceof Error ? e.message : "Грешка при зареждане." })));
    run();
    const off = onAdminChanged(run);
    return () => {
      alive = false;
      off();
    };
    // `load` is a new function on every render; `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** Loading text, or the error, while useAdminData has nothing to show yet. */
export function AdminLoading({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="rounded-2xl bg-hot/15 px-5 py-4 text-sm font-bold text-hot">
      {error} Опресни страницата.
    </p>
  ) : (
    <p className="text-muted">Зареждаме…</p>
  );
}

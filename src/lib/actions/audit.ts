"use server";

import { redirect } from "next/navigation";
import { assertArea } from "../auth";
import { verifyAudit } from "../admin/audit";

/** "Провери журнала": recomputes the hash chain and reports the first broken row, if any. */
export async function verifyAuditAction(): Promise<void> {
  await assertArea("audit");
  const broken = await verifyAudit();
  redirect(`/admin/audit?verified=${broken === null ? "ok" : broken}`);
}

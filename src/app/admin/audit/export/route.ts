// CSV export of the audit log with the current filters (admins only). The export itself is
// recorded in the log, as the skill asks for every download of personal data.
import { assertArea } from "@/lib/auth";
import { cleanFilters, listAudit } from "@/lib/admin/audit";
import { demoAudit } from "@/lib/demo-security";
import { requestMeta } from "@/lib/request-meta";
import { actionLabel } from "@/lib/security/audit-format";
import { logEvent } from "@/lib/security/supabase-mfa";
import { serverClient } from "@/lib/supabase/server";

const MAX_ROWS = 5000;

function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v);
  // Spreadsheet formula injection: a leading = + - @ would run as a formula in Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  let user;
  try {
    user = await assertArea("audit");
  } catch {
    return new Response("Нямаш права.", { status: 403 });
  }
  const filters = cleanFilters(Object.fromEntries(new URL(req.url).searchParams));
  const { rows, total } = await listAudit(filters, 0, MAX_ROWS);
  const head = ["id", "време", "действие", "описание", "резултат", "причина", "тип", "потребител", "обект", "обект id", "ip", "браузър", "сесия", "данни"];
  const lines = rows.map((r) =>
    [r.id, r.at, r.action, actionLabel(r.action), r.result, r.reason, r.actor_type, r.actor_id, r.target_type, r.target_id, r.ip, r.user_agent, r.session_ref, r.data]
      .map(csvCell)
      .join(","),
  );
  const meta = await requestMeta();
  const db = await serverClient();
  const data = { rows: rows.length, total, filters };
  if (db) await logEvent(db, "security.audit.exported", "success", { data, ip: meta.ip, userAgent: meta.userAgent, requestId: meta.requestId });
  else demoAudit({ action: "security.audit.exported", actorId: user.id, data, ip: meta.ip, userAgent: meta.userAgent });

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(`\uFEFF${[head.map(csvCell).join(","), ...lines].join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="zhurnal-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

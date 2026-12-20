import "server-only";
import { headers } from "next/headers";

/** IP, shortened user agent and request id of the current request, for the audit log. */
export async function requestMeta(): Promise<{ ip: string; userAgent: string; requestId: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return {
    ip,
    userAgent: (h.get("user-agent") ?? "").slice(0, 200),
    requestId: (h.get("x-request-id") ?? crypto.randomUUID()).slice(0, 64),
  };
}

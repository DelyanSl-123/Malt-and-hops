import { connection } from "next/server";
import { publicClient } from "@/lib/supabase/public";

/**
 * Health check for the hosting's uptime monitor: 200 when the app and its database answer,
 * 503 when the database does not. Returns no data beyond the status.
 */
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  const db = publicClient();
  if (!db) return Response.json({ status: "ok", database: "demo" }, { headers });

  const { error } = await db.from("settings").select("id").eq("id", 1).abortSignal(AbortSignal.timeout(3000)).maybeSingle();
  if (error) {
    console.error("[health] database:", error.message);
    return Response.json({ status: "error", database: "unreachable" }, { status: 503, headers });
  }
  return Response.json({ status: "ok", database: "ok" }, { headers });
}

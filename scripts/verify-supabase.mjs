// Checks a real Supabase project: content is readable, and each role can do exactly what it should.
// Needs the migration, seed.sql and demo-users.sql applied, and the values from .env.local.
// Usage: npm run verify:supabase
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (e.g. in .env.local).");
  process.exit(1);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
let failed = 0;
function check(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? `  (${detail})` : ""}`);
}

async function signIn(email) {
  const c = createClient(url, key, opts);
  const { error } = await c.auth.signInWithPassword({ email, password: "demo1234" });
  check(`sign in as ${email}`, !error, error?.message);
  return c;
}

const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const booking = (extra = {}) => ({
  name: "Проверка", phone: "0880000000", date: tomorrow, time: "19:00", guests: 2, note: "verify-supabase", ...extra,
});

// Stop early when the project cannot be reached, so "cannot" checks don't pass by accident.
try {
  const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
} catch (error) {
  console.error(`✗ cannot reach ${url} (${error.message}). Check the URL, the key and the network.`);
  process.exit(1);
}

// Guest (not signed in)
const anon = createClient(url, key, opts);
{
  const { data: beers, error } = await anon.from("beers").select("slug");
  check("guest reads beers", !error && beers.length > 0, error?.message ?? `${beers.length} beers`);
  const { data: settings } = await anon.from("settings").select("name").single();
  check("guest reads settings", Boolean(settings?.name));
  const { data: res } = await anon.from("reservations").select("id");
  check("guest cannot read reservations", (res ?? []).length === 0);
  const { error: insErr } = await anon.from("reservations").insert(booking());
  check("guest can book a table", !insErr, insErr?.message);
  const { error: badErr } = await anon.from("reservations").insert(booking({ status: "confirmed" }));
  check("guest cannot book as already confirmed", Boolean(badErr));
  const { error: beerErr, count } = await anon.from("beers").update({ price_eur: 0 }, { count: "exact" }).eq("slug", "hmelna-burya");
  check("guest cannot change prices", Boolean(beerErr) || count === 0);
  const { error: rpcErr } = await anon.rpc("admin_list_users");
  check("guest cannot list users", Boolean(rpcErr));
}

// Client
const client = await signIn("client@demo.bg");
{
  const { data: role } = await client.rpc("my_role");
  check("client has role client", role === "client", role);
  const { data: { user } } = await client.auth.getUser();
  const { error: insErr } = await client.from("reservations").insert(booking({ user_id: user.id }));
  check("client can book for themselves", !insErr, insErr?.message);
  const { data: own } = await client.from("reservations").select("user_id");
  check("client sees only own reservations", own.length > 0 && own.every((r) => r.user_id === user.id), `${own.length} rows`);
  const { error: listErr } = await client.rpc("admin_list_users");
  check("client cannot list users", Boolean(listErr));
  const { error: roleErr } = await client.from("profiles").update({ role: "admin" }).eq("id", user.id);
  check("client cannot make themselves admin", Boolean(roleErr));
}

// Staff
const staff = await signIn("staff@demo.bg");
{
  const { data: role } = await staff.rpc("my_role");
  check("staff has role staff", role === "staff", role);
  const { data: all } = await staff.from("reservations").select("id, user_id");
  check("staff sees all reservations", all.some((r) => r.user_id === null) && all.some((r) => r.user_id !== null));
  const { error: upErr, count: upCount } = await staff.from("beers").update({ available: true }, { count: "exact" }).eq("slug", "hmelna-burya");
  check("staff can edit beers", !upErr && upCount === 1, upErr?.message);
  const { count: delCount } = await staff.from("reservations").delete({ count: "exact" }).eq("note", "verify-supabase");
  check("staff cannot delete reservations", delCount === 0);
  const { count: brCount } = await staff.from("breweries").update({ city: "X" }, { count: "exact" }).eq("slug", "rila-bryu");
  check("staff cannot edit breweries", !brCount);
}

// Admin
const admin = await signIn("admin@demo.bg");
{
  const { data: role } = await admin.rpc("my_role");
  check("admin has role admin", role === "admin", role);
  const { data: users, error } = await admin.rpc("admin_list_users");
  check("admin lists users", !error && users.length >= 3, error?.message ?? `${users?.length} users`);
  const { count, error: delErr } = await admin.from("reservations").delete({ count: "exact" }).eq("note", "verify-supabase");
  check("admin deletes test reservations (cleanup)", !delErr && count >= 2, delErr?.message ?? `${count} deleted`);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);

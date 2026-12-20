import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { aiBotGroups, matchAiBot } from "@/lib/security/ai-bots";

const PROTECTED = ["/admin", "/account"];
/** Paths where the session is refreshed and checked (the rest only gets the AI-bot check). */
const SESSION_PATHS = ["/admin", "/account", "/login", "/register", "/auth"];
const BOT_GROUPS = aiBotGroups();
const botCounts = new Map<string, number>();

/**
 * AI crawlers in the blocked groups (AI_BOT_BLOCK, default: training) get 403 on every page,
 * image and API call. robots.txt stays
 * readable for them, so they can see they are excluded. Normal browsers, Googlebot and link
 * previews are not matched. A scraper that pretends to be a browser passes: see README.
 */
function blockAiBot(request: NextRequest): NextResponse | null {
  const bot = matchAiBot(request.headers.get("user-agent"), BOT_GROUPS);
  if (!bot) return null;
  const n = (botCounts.get(bot) ?? 0) + 1;
  botCounts.set(bot, n);
  // Bot name and count only: no IP for a blocked crawler.
  console.info(`[ai-bot] blocked ${bot} (${n} since start) ${request.nextUrl.pathname}`);
  return new NextResponse("AI crawlers are not allowed on this site. See /robots.txt.\n", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", Vary: "User-Agent" },
  });
}

/**
 * Refreshes the Supabase session cookie and does an optimistic check for protected areas.
 * The real role check happens on the server in every admin page and action (src/lib/auth.ts) and in RLS.
 */
export async function proxy(request: NextRequest) {
  const blocked = blockAiBot(request);
  if (blocked) return blocked;
  const { pathname, search } = request.nextUrl;
  if (!SESSION_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  };

  if (!isSupabaseConfigured) {
    if (isProtected && !request.cookies.has("demo-user")) return toLogin();
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (isProtected && !user) return toLogin();
  return response;
}

export const config = {
  // Everything except robots.txt (bots must be able to read it) and Next.js build files.
  matcher: ["/((?!robots\\.txt|_next/static|_next/webpack-hmr).*)"],
};

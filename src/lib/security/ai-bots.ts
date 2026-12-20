// AI crawlers and chatbot fetchers (web-auth-security skill). Normal search engines (Googlebot,
// Bingbot) and link previews (facebookexternalhit, Twitterbot, LinkedInBot) are NOT here.
// The list changes over time: re-check the vendors' crawler documentation when touching this.
// Last checked 2026-12-20 (Search Engine Journal's AI crawler list, Nov 2026).

export const AI_BOTS = {
  /** Collect pages to train models. */
  training: [
    "GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "Applebot-Extended",
    "meta-externalagent", "CCBot", "Bytespider", "Amazonbot", "cohere-ai",
    "cohere-training-data-crawler", "MistralAI-Training", "AI2Bot", "Diffbot",
    "ElevenlabsCrawler", "Reflectionbot", "Google-CloudVertexBot",
  ],
  /** Index pages for AI search answers. */
  search: [
    "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "meta-webindexer",
    "MistralAI-Index", "Amzn-SearchBot", "DuckAssistBot", "YouBot", "ExaSearchBot",
  ],
  /** Fetch a page live when a chatbot user asks about it (often ignore robots.txt). */
  userFetch: [
    "ChatGPT-User", "Claude-User", "Claude-Web", "Claude-Agent", "Perplexity-User", "meta-externalfetcher",
    "MistralAI-User", "Amzn-User", "Google-Agent", "Google-GeminiNotebook", "Gemini-Deep-Research", "GrokBot-LinkPreview",
  ],
} as const;

export type AiBotGroup = keyof typeof AI_BOTS;
export const ALL_AI_GROUPS: AiBotGroup[] = ["training", "search", "userFetch"];

/** Opt-out tokens read from robots.txt only; Google and Apple crawl with their normal bots. */
const ROBOTS_ONLY = new Set<string>(["Google-Extended", "Applebot-Extended"]);

/**
 * The site owner's choice (2026-12-20): block only the crawlers that collect data for training,
 * so the bar still shows up in ChatGPT/Claude/Perplexity answers and AI search.
 */
export const DEFAULT_AI_GROUPS: AiBotGroup[] = ["training"];

/** AI_BOT_BLOCK=training,search,userFetch (default: training only; "none" turns blocking off). */
export function aiBotGroups(env = process.env.AI_BOT_BLOCK): AiBotGroup[] {
  if (!env) return DEFAULT_AI_GROUPS;
  if (env.trim() === "none") return [];
  return env
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is AiBotGroup => (ALL_AI_GROUPS as string[]).includes(s));
}

export function aiBotTokens(groups: AiBotGroup[] = ALL_AI_GROUPS): string[] {
  return groups.flatMap((g) => [...AI_BOTS[g]]);
}

/** Case-insensitive whole-token match; returns the bot's name or null. */
export function matchAiBot(userAgent: string | null | undefined, groups: AiBotGroup[] = ALL_AI_GROUPS): string | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  for (const token of aiBotTokens(groups)) {
    if (ROBOTS_ONLY.has(token)) continue;
    const t = token.toLowerCase();
    const i = ua.indexOf(t);
    if (i < 0) continue;
    const before = i === 0 ? "" : ua[i - 1];
    const after = ua[i + t.length] ?? "";
    if (!/[a-z0-9-]/.test(before) && !/[a-z0-9-]/.test(after)) return token;
  }
  return null;
}

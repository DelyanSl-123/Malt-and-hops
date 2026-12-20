import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { aiBotGroups, aiBotTokens } from "@/lib/security/ai-bots";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin"] },
      // AI training, AI search and chatbot fetchers (AI_BOT_BLOCK). Googlebot and Bingbot stay allowed.
      ...(aiBotGroups().length ? [{ userAgent: aiBotTokens(aiBotGroups()), disallow: "/" }] : []),
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { aiBotGroups, aiBotTokens } from "@/lib/security/ai-bots";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin"] },
      // AI crawlers in the blocked groups (AI_BOT_BLOCK, default: training only). Googlebot and Bingbot stay allowed.
      ...(aiBotGroups().length ? [{ userAgent: aiBotTokens(aiBotGroups()), disallow: "/" }] : []),
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

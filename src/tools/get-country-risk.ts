import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchNews } from "../feeds.js";
import { textContent } from "../format.js";
import type { RssItem } from "../types.js";

const RISK_CATEGORIES = ["conflict", "geopolitics", "defense", "diplomacy", "nuclear", "cyber"];

export function register(server: McpServer): void {
  server.tool(
    "get_country_risk",
    "Assess country risk by aggregating recent news across conflict, geopolitics, defense, diplomacy, nuclear, and cyber categories for a given country. Returns a heuristic risk profile based on media activity.",
    {
      country: z
        .string()
        .describe("Country name (e.g. 'Ukraine', 'Iran', 'Taiwan')"),
      timeframe: z
        .enum(["24h", "7d", "30d"])
        .default("7d")
        .describe("Time window for analysis"),
    },
    async ({ country, timeframe }) => {
      const countryLower = country.toLowerCase();
      const allItems: Array<RssItem & { _category: string }> = [];

      // Fetch news across risk-related categories concurrently
      const results = await Promise.allSettled(
        RISK_CATEGORIES.map(async (cat) => {
          const items = await fetchNews(cat, 100);
          return { cat, items };
        })
      );

      for (const result of results) {
        if (result.status !== "fulfilled") continue;
        const { cat, items } = result.value;

        const matching = items.filter(
          (item) =>
            item.title?.toLowerCase().includes(countryLower) ||
            item.description?.toLowerCase().includes(countryLower)
        );

        for (const item of matching) {
          allItems.push({ ...item, _category: cat });
        }
      }

      // Filter by timeframe
      const now = Date.now();
      const timeframeMs =
        timeframe === "24h"
          ? 24 * 60 * 60 * 1000
          : timeframe === "7d"
            ? 7 * 24 * 60 * 60 * 1000
            : 30 * 24 * 60 * 60 * 1000;

      const filtered = allItems.filter((item) => {
        if (!item.pubDate) return true;
        const pubTime = new Date(item.pubDate).getTime();
        return !isNaN(pubTime) && now - pubTime <= timeframeMs;
      });

      // Build risk profile
      const categoryBreakdown: Record<string, number> = {};
      for (const item of filtered) {
        categoryBreakdown[item._category] = (categoryBreakdown[item._category] || 0) + 1;
      }

      const totalMentions = filtered.length;
      const riskLevel =
        totalMentions >= 50
          ? "CRITICAL"
          : totalMentions >= 20
            ? "HIGH"
            : totalMentions >= 5
              ? "MODERATE"
              : totalMentions > 0
                ? "LOW"
                : "MINIMAL";

      const sections: string[] = [
        `# COUNTRY RISK ASSESSMENT: ${country.toUpperCase()}`,
        `Period: last ${timeframe} | Generated: ${new Date().toISOString()}`,
        `\n## Risk Level: ${riskLevel}`,
        `Total media mentions: ${totalMentions}`,
      ];

      if (Object.keys(categoryBreakdown).length > 0) {
        sections.push("\n## Category Breakdown");
        for (const [cat, count] of Object.entries(categoryBreakdown).sort(
          (a, b) => b[1] - a[1]
        )) {
          sections.push(`- ${cat}: ${count} mentions`);
        }
      }

      if (filtered.length > 0) {
        sections.push("\n## Top Headlines");
        const top = filtered.slice(0, 10);
        for (const item of top) {
          sections.push(
            `- [${item._category}] ${item.title} (${item.source || "Unknown"})`
          );
        }
      }

      return textContent(sections.join("\n"));
    }
  );
}

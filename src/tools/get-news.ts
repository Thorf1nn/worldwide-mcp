import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchNews, FEEDS } from "../feeds.js";
import { truncateResults, textContent } from "../format.js";

const categories = Object.keys(FEEDS) as [string, ...string[]];

export function register(server: McpServer): void {
  server.tool(
    "get_news",
    "Fetch latest news articles from 150+ RSS feeds aggregated by World Monitor. Filter by category and keywords.",
    {
      category: z
        .enum(categories)
        .optional()
        .describe("News category filter"),
      limit: z
        .number()
        .min(1)
        .max(100)
        .default(25)
        .describe("Maximum number of articles to return"),
      search: z
        .string()
        .optional()
        .describe("Keyword search filter on title and description"),
    },
    async ({ category, limit, search }) => {
      const items = await fetchNews(category, limit, search);

      if (items.length === 0) {
        return textContent("No news articles found matching your criteria.");
      }

      const text = truncateResults(
        items,
        limit,
        (item) =>
          `**${item.title}**\nSource: ${item.source || "Unknown"} | ${item.pubDate || ""}\n${item.link || ""}${item.description ? `\n${item.description.slice(0, 200)}` : ""}`,
        "articles"
      );

      return textContent(text);
    }
  );
}

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchNews } from "../feeds.js";
import { textContent } from "../format.js";

const BRIEF_CATEGORIES = [
  "geopolitics",
  "defense",
  "conflict",
  "diplomacy",
  "energy",
  "cyber",
  "nuclear",
  "climate",
];

export function register(server: McpServer): void {
  server.tool(
    "get_world_brief",
    "Get a structured world situation brief aggregating top headlines across key categories (geopolitics, defense, conflict, diplomacy, energy, cyber, nuclear, climate).",
    {
      categories: z
        .array(z.string())
        .optional()
        .describe(
          "Categories to include in brief. Defaults to all key categories."
        ),
      limit: z
        .number()
        .min(1)
        .max(50)
        .default(5)
        .describe("Number of top items per category"),
    },
    async ({ categories, limit }) => {
      const cats = categories && categories.length > 0 ? categories : BRIEF_CATEGORIES;
      const sections: string[] = [];

      // Fetch all categories concurrently
      const results = await Promise.allSettled(
        cats.map(async (cat) => {
          const items = await fetchNews(cat, limit);
          return { cat, items };
        })
      );

      for (const result of results) {
        if (result.status !== "fulfilled" || result.value.items.length === 0) continue;
        const { cat, items } = result.value;
        const lines = items.map(
          (item) => `- ${item.title} (${item.source || "Unknown"}, ${item.pubDate || ""})`
        );
        sections.push(`## ${cat.toUpperCase()}\n${lines.join("\n")}`);
      }

      if (sections.length === 0) {
        return textContent("Unable to generate world brief. No data available from RSS feeds.");
      }

      const brief = `# WORLD SITUATION BRIEF\nGenerated: ${new Date().toISOString()}\n\n${sections.join("\n\n")}`;
      return textContent(brief);
    }
  );
}

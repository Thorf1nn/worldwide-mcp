import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";

const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

interface GdeltArticle {
  url: string;
  title: string;
  seendate: string;
  socialimage?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
}

interface GdeltResponse {
  articles?: GdeltArticle[];
}

export function register(server: McpServer): void {
  server.tool(
    "search_events",
    "Search global events and news articles via the GDELT Project database. Covers events worldwide with near-real-time updates.",
    {
      query: z.string().describe("Search query (e.g. 'missile strike', 'earthquake Turkey')"),
      country: z
        .string()
        .optional()
        .describe("Filter by source country (e.g. 'US', 'FR', 'RU')"),
      dateFrom: z
        .string()
        .optional()
        .describe("Start date in YYYYMMDDHHMMSS format (e.g. '20240101000000')"),
      dateTo: z
        .string()
        .optional()
        .describe("End date in YYYYMMDDHHMMSS format"),
      limit: z
        .number()
        .min(1)
        .max(250)
        .default(25)
        .describe("Maximum number of results"),
    },
    async ({ query, country, dateFrom, dateTo, limit }) => {
      const params: Record<string, string | number | undefined> = {
        query,
        mode: "ArtList",
        maxrecords: limit,
        format: "json",
        sort: "DateDesc",
      };

      if (country) params.sourcecountry = country;
      if (dateFrom) params.startdatetime = dateFrom;
      if (dateTo) params.enddatetime = dateTo;

      const resp = await apiRequest<GdeltResponse>({
        url: "https://api.gdeltproject.org/api/v2/doc/doc",
        absolute: true,
        params,
        cacheTtlMs: CACHE_TTL,
        timeout: 20000,
      });

      if (!resp.ok) return errorContent(resp);

      const articles = resp.data?.articles || [];

      if (articles.length === 0) {
        return textContent(`No GDELT events found for query: "${query}"`);
      }

      const text = truncateResults(
        articles,
        limit,
        (a) =>
          `**${a.title}**\nDate: ${a.seendate || "Unknown"} | Source: ${a.domain || "Unknown"}${a.sourcecountry ? ` (${a.sourcecountry})` : ""}\n${a.url}`,
        "events"
      );

      return textContent(
        `# GDELT Event Search: "${query}"\nResults: ${articles.length}\n\n${text}`
      );
    }
  );
}

import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface PolymarketEvent {
  id: string;
  title: string;
  slug: string;
  endDate?: string;
  markets?: Array<{
    id: string;
    question: string;
    outcomePrices?: string;
    volume?: number;
    groupItemTitle?: string;
  }>;
}

export function register(server: McpServer): void {
  server.tool(
    "get_prediction_markets",
    "Fetch geopolitical prediction market data from Polymarket via World Monitor proxy. Shows probability estimates for world events based on market trading.",
    {
      search: z
        .string()
        .optional()
        .describe("Search query to filter markets (e.g. 'war', 'election', 'ceasefire')"),
      limit: z
        .number()
        .min(1)
        .max(100)
        .default(20)
        .describe("Maximum number of markets to return"),
    },
    async ({ search, limit }) => {
      // Use Polymarket Gamma API directly
      const resp = await apiRequest<PolymarketEvent[]>({
        url: "https://gamma-api.polymarket.com/events",
        absolute: true,
        params: {
          limit,
          active: true,
          closed: false,
          ...(search ? { title_contains: search } : {}),
        },
        cacheTtlMs: CACHE_TTL,
      });

      if (!resp.ok) return errorContent(resp);

      const events = resp.data || [];

      if (events.length === 0) {
        return textContent(
          `No prediction markets found${search ? ` matching "${search}"` : ""}.`
        );
      }

      const text = truncateResults(
        events,
        limit,
        (e) => {
          const market = e.markets?.[0];
          let probStr = "N/A";
          if (market?.outcomePrices) {
            try {
              const prices = JSON.parse(market.outcomePrices);
              if (Array.isArray(prices) && prices.length > 0) {
                probStr = `${(parseFloat(prices[0]) * 100).toFixed(1)}%`;
              }
            } catch { /* ignore */ }
          }
          const vol = market?.volume !== undefined
            ? `$${Math.round(market.volume).toLocaleString()}`
            : "N/A";
          return `**${e.title}**\nProbability: ${probStr} | Volume: ${vol}${e.endDate ? ` | Closes: ${e.endDate}` : ""}`;
        },
        "markets"
      );

      return textContent(
        `# Prediction Markets (Polymarket)\nTotal: ${events.length}\n\n${text}`
      );
    }
  );
}

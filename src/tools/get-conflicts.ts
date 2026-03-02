import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";
import { config } from "../config.js";
import type { ConflictEvent } from "../types.js";

const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export function register(server: McpServer): void {
  server.tool(
    "get_conflicts",
    "Fetch armed conflict events from the ACLED (Armed Conflict Location & Event Data) database. Returns real-time data on political violence and protests worldwide. Requires ACLED_ACCESS_TOKEN.",
    {
      country: z
        .string()
        .optional()
        .describe("Country name (e.g. 'Ukraine', 'Syria', 'Myanmar')"),
      region: z
        .string()
        .optional()
        .describe("Region name (e.g. 'Middle East', 'Eastern Europe')"),
      event_type: z
        .enum([
          "Battles",
          "Explosions/Remote violence",
          "Violence against civilians",
          "Protests",
          "Riots",
          "Strategic developments",
        ])
        .optional()
        .describe("ACLED event type filter"),
      days: z
        .number()
        .min(1)
        .max(365)
        .default(30)
        .describe("Number of days to look back"),
      limit: z
        .number()
        .min(1)
        .max(500)
        .default(50)
        .describe("Maximum number of events to return"),
    },
    async ({ country, region, event_type, days, limit }) => {
      if (!config.acledToken) {
        return textContent(
          "ACLED API requires authentication. Set ACLED_ACCESS_TOKEN in your environment.\nGet a free key at: https://acleddata.com/register/"
        );
      }

      const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];

      const params: Record<string, string | number | undefined> = {
        key: config.acledToken,
        event_date: `${dateFrom}|${new Date().toISOString().split("T")[0]}`,
        event_date_where: "BETWEEN",
        limit,
      };

      if (country) params.country = country;
      if (region) params.region = region;
      if (event_type) params.event_type = event_type;

      const resp = await apiRequest<{ data?: ConflictEvent[] }>({
        url: "https://api.acleddata.com/acled/read",
        absolute: true,
        params,
        cacheTtlMs: CACHE_TTL,
        timeout: 20000,
      });

      if (!resp.ok) return errorContent(resp);

      const events = resp.data?.data || [];

      if (events.length === 0) {
        return textContent("No conflict events found matching your criteria.");
      }

      // Summary stats
      const fatalityTotal = events.reduce(
        (sum, e) => sum + (e.fatalities || 0),
        0
      );
      const typeCounts: Record<string, number> = {};
      for (const e of events) {
        typeCounts[e.event_type] = (typeCounts[e.event_type] || 0) + 1;
      }

      const header = [
        `# ACLED Conflict Data`,
        `Period: last ${days} days${country ? ` | Country: ${country}` : ""}${region ? ` | Region: ${region}` : ""}`,
        `Events: ${events.length} | Total fatalities: ${fatalityTotal}`,
        "",
        "## Event Type Breakdown",
        ...Object.entries(typeCounts)
          .sort((a, b) => b[1] - a[1])
          .map(([type, count]) => `- ${type}: ${count}`),
        "",
        "## Events",
      ].join("\n");

      const text = truncateResults(
        events,
        limit,
        (e) =>
          `**${e.event_type}** — ${e.event_date}\nLocation: ${e.location || e.admin1 || ""}, ${e.country}\nActors: ${e.actor1 || "Unknown"}${e.actor2 ? ` vs ${e.actor2}` : ""}\nFatalities: ${e.fatalities ?? "Unknown"}${e.notes ? `\n${e.notes.slice(0, 150)}` : ""}`,
        "events"
      );

      return textContent(`${header}\n${text}`);
    }
  );
}

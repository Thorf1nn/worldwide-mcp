import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { textContent } from "../format.js";
import { config } from "../config.js";
import type { FredObservation } from "../types.js";

const CACHE_TTL = 60 * 60 * 1000; // 1 hour

interface FredSeriesResponse {
  seriess?: Array<{
    id: string;
    title: string;
    units: string;
    frequency: string;
  }>;
}

interface FredObsResponse {
  observations?: FredObservation[];
}

export function register(server: McpServer): void {
  server.tool(
    "get_economic_indicators",
    "Fetch economic indicator data from the Federal Reserve Economic Data (FRED) API. Common series: GDP, UNRATE (unemployment), CPIAUCSL (CPI), DFF (fed funds rate), T10Y2Y (yield curve). Requires FRED_API_KEY.",
    {
      series_id: z
        .string()
        .describe(
          "FRED series ID (e.g. 'GDP', 'UNRATE', 'CPIAUCSL', 'DFF', 'T10Y2Y', 'PAYEMS')"
        ),
      start_date: z
        .string()
        .optional()
        .describe("Start date in YYYY-MM-DD format"),
      end_date: z
        .string()
        .optional()
        .describe("End date in YYYY-MM-DD format"),
      limit: z
        .number()
        .min(1)
        .max(1000)
        .default(24)
        .describe("Number of observations to return"),
    },
    async ({ series_id, start_date, end_date, limit }) => {
      if (!config.fredApiKey) {
        return textContent(
          "FRED API requires an API key. Set FRED_API_KEY in your environment.\nGet a free key at: https://fred.stlouisfed.org/docs/api/api_key.html"
        );
      }

      // Fetch series metadata and observations in parallel
      const [metaResp, obsResp] = await Promise.all([
        apiRequest<FredSeriesResponse>({
          url: "https://api.stlouisfed.org/fred/series",
          absolute: true,
          params: {
            series_id,
            api_key: config.fredApiKey,
            file_type: "json",
          },
          cacheTtlMs: CACHE_TTL,
        }),
        apiRequest<FredObsResponse>({
          url: "https://api.stlouisfed.org/fred/series/observations",
          absolute: true,
          params: {
            series_id,
            api_key: config.fredApiKey,
            file_type: "json",
            sort_order: "desc",
            limit,
            observation_start: start_date,
            observation_end: end_date,
          },
          cacheTtlMs: CACHE_TTL,
        }),
      ]);

      if (!obsResp.ok) return errorContent(obsResp);

      const series = metaResp.data?.seriess?.[0];
      const observations = obsResp.data?.observations || [];

      if (observations.length === 0) {
        return textContent(`No data found for FRED series: ${series_id}`);
      }

      // Filter out missing values
      const valid = observations.filter((o) => o.value !== ".");

      const sections: string[] = [
        `# FRED Economic Data: ${series?.title || series_id}`,
        `Series: ${series_id}${series?.units ? ` | Units: ${series.units}` : ""}${series?.frequency ? ` | Frequency: ${series.frequency}` : ""}`,
        "",
      ];

      if (valid.length > 0) {
        sections.push("## Recent Observations");
        // Show observations (already sorted desc)
        for (const obs of valid.slice(0, limit)) {
          sections.push(`${obs.date}: ${obs.value}`);
        }

        // Latest value highlight
        const latest = valid[0];
        sections.unshift(
          sections[0],
          `**Latest**: ${latest.value} (${latest.date})`
        );
        sections.splice(0, 1); // remove duplicate first line
      }

      return textContent(sections.join("\n"));
    }
  );
}

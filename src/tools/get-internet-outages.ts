import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";
import { config } from "../config.js";

const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

interface RadarOutage {
  asn: number;
  asName: string;
  country: string;
  startTime: string;
  endTime?: string;
  type?: string;
  scope?: string;
}

interface RadarResponse {
  result?: {
    outages?: RadarOutage[];
  };
}

export function register(server: McpServer): void {
  server.tool(
    "get_internet_outages",
    "Fetch internet outage data from Cloudflare Radar. Detects network disruptions, shutdowns, and anomalies worldwide. Requires CLOUDFLARE_API_TOKEN.",
    {
      country: z
        .string()
        .optional()
        .describe("2-letter country code (e.g. 'US', 'IR', 'RU')"),
      limit: z
        .number()
        .min(1)
        .max(100)
        .default(20)
        .describe("Maximum number of outages to return"),
    },
    async ({ country, limit }) => {
      if (!config.cloudflareToken) {
        return textContent(
          "Cloudflare Radar API requires an API token. Set CLOUDFLARE_API_TOKEN in your environment.\nGet one at: https://dash.cloudflare.com/profile/api-tokens"
        );
      }

      const params: Record<string, string | number | undefined> = {
        limit,
        format: "json",
      };
      if (country) params.location = country;

      const resp = await apiRequest<RadarResponse>({
        url: "https://api.cloudflare.com/client/v4/radar/annotations/outages",
        absolute: true,
        params,
        headers: {
          Authorization: `Bearer ${config.cloudflareToken}`,
        },
        cacheTtlMs: CACHE_TTL,
      });

      if (!resp.ok) return errorContent(resp);

      const outages = resp.data?.result?.outages || [];

      if (outages.length === 0) {
        return textContent(
          `No internet outages detected${country ? ` in ${country}` : ""}.`
        );
      }

      const text = truncateResults(
        outages,
        limit,
        (o) =>
          `**${o.asName}** (AS${o.asn}) — ${o.country}\nStart: ${o.startTime}${o.endTime ? ` | End: ${o.endTime}` : " | ONGOING"}${o.type ? ` | Type: ${o.type}` : ""}${o.scope ? ` | Scope: ${o.scope}` : ""}`,
        "outages"
      );

      return textContent(
        `# Internet Outages (Cloudflare Radar)${country ? ` — ${country}` : ""}\nTotal: ${outages.length}\n\n${text}`
      );
    }
  );
}

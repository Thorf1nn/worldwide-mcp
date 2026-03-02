import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";
import type { VesselData } from "../types.js";

const CACHE_TTL = 3 * 60 * 1000; // 3 minutes

export function register(server: McpServer): void {
  server.tool(
    "get_naval_vessels",
    "Track naval vessels in real-time via AIS (Automatic Identification System) data proxied through World Monitor. Returns vessel name, position, speed, course, type, and flag.",
    {
      latMin: z.number().min(-90).max(90).optional().describe("Bounding box south latitude"),
      latMax: z.number().min(-90).max(90).optional().describe("Bounding box north latitude"),
      lonMin: z.number().min(-180).max(180).optional().describe("Bounding box west longitude"),
      lonMax: z.number().min(-180).max(180).optional().describe("Bounding box east longitude"),
      vesselType: z
        .string()
        .optional()
        .describe("Filter by vessel type keyword (e.g. 'cargo', 'tanker', 'military', 'fishing')"),
      limit: z
        .number()
        .min(1)
        .max(200)
        .default(50)
        .describe("Maximum number of vessels to return"),
    },
    async ({ latMin, latMax, lonMin, lonMax, vesselType, limit }) => {
      const params: Record<string, string | number | undefined> = {};

      if (
        latMin !== undefined &&
        latMax !== undefined &&
        lonMin !== undefined &&
        lonMax !== undefined
      ) {
        params.latMin = latMin;
        params.latMax = latMax;
        params.lonMin = lonMin;
        params.lonMax = lonMax;
      }

      const resp = await apiRequest<VesselData[] | { vessels?: VesselData[] }>({
        url: "/ais-snapshot",
        params,
        cacheTtlMs: CACHE_TTL,
        timeout: 20000,
      });

      if (!resp.ok) return errorContent(resp);

      let vessels: VesselData[] = Array.isArray(resp.data)
        ? resp.data
        : resp.data?.vessels || [];

      // Client-side type filter
      if (vesselType) {
        const typeFilter = vesselType.toLowerCase();
        vessels = vessels.filter(
          (v) => v.type?.toLowerCase().includes(typeFilter) || v.name?.toLowerCase().includes(typeFilter)
        );
      }

      if (vessels.length === 0) {
        return textContent("No vessels found matching your criteria.");
      }

      // Count by flag
      const flagCounts: Record<string, number> = {};
      for (const v of vessels) {
        const flag = v.flag || "Unknown";
        flagCounts[flag] = (flagCounts[flag] || 0) + 1;
      }

      const header = [
        `# AIS Vessel Tracking`,
        `Total vessels: ${vessels.length}`,
        "",
        "## By Flag",
        ...Object.entries(flagCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([flag, count]) => `- ${flag}: ${count}`),
        "",
        "## Vessels",
      ].join("\n");

      const text = truncateResults(
        vessels,
        limit,
        (v) =>
          `**${v.name || v.mmsi}** (MMSI: ${v.mmsi})${v.flag ? ` | Flag: ${v.flag}` : ""}${v.type ? ` | Type: ${v.type}` : ""}\nPosition: ${v.lat.toFixed(4)}, ${v.lon.toFixed(4)}${v.speed !== undefined ? ` | Speed: ${v.speed} kn` : ""}${v.course !== undefined ? ` | Course: ${v.course}°` : ""}${v.destination ? ` | Dest: ${v.destination}` : ""}`,
        "vessels"
      );

      return textContent(`${header}\n${text}`);
    }
  );
}

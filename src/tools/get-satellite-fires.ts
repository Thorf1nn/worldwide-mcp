import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";
import { config } from "../config.js";
import type { FireData } from "../types.js";

const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

export function register(server: McpServer): void {
  server.tool(
    "get_satellite_fires",
    "Detect active fires and thermal anomalies worldwide using NASA FIRMS (Fire Information for Resource Management System) satellite data. Requires NASA_FIRMS_API_KEY.",
    {
      country: z
        .string()
        .optional()
        .describe("3-letter country code (e.g. 'USA', 'BRA', 'AUS')"),
      latMin: z.number().min(-90).max(90).optional().describe("Bounding box south latitude"),
      latMax: z.number().min(-90).max(90).optional().describe("Bounding box north latitude"),
      lonMin: z.number().min(-180).max(180).optional().describe("Bounding box west longitude"),
      lonMax: z.number().min(-180).max(180).optional().describe("Bounding box east longitude"),
      days: z
        .number()
        .min(1)
        .max(10)
        .default(1)
        .describe("Number of days to look back (max 10)"),
      limit: z
        .number()
        .min(1)
        .max(500)
        .default(50)
        .describe("Maximum number of fire detections to return"),
    },
    async ({ country, latMin, latMax, lonMin, lonMax, days, limit }) => {
      if (!config.firmsApiKey) {
        return textContent(
          "NASA FIRMS API requires an API key. Set NASA_FIRMS_API_KEY in your environment.\nGet a free key at: https://firms.modaps.eosdis.nasa.gov/api/area/"
        );
      }

      // FIRMS API: /api/area/csv/{api_key}/VIIRS_SNPP_NRT/{area}/{days}
      let area: string;
      if (country) {
        area = country;
      } else if (
        latMin !== undefined &&
        latMax !== undefined &&
        lonMin !== undefined &&
        lonMax !== undefined
      ) {
        area = `${lonMin},${latMin},${lonMax},${latMax}`;
      } else {
        area = "world";
      }

      const resp = await apiRequest<string>({
        url: `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${config.firmsApiKey}/VIIRS_SNPP_NRT/${area}/${days}`,
        absolute: true,
        cacheTtlMs: CACHE_TTL,
        timeout: 30000,
      });

      if (!resp.ok) return errorContent(resp);

      // Parse CSV response
      const csvText = resp.data as string;
      const lines = csvText.split("\n").filter((l) => l.trim());

      if (lines.length <= 1) {
        return textContent("No fire detections found for the specified area and time period.");
      }

      const headers = lines[0].split(",");
      const latIdx = headers.indexOf("latitude");
      const lonIdx = headers.indexOf("longitude");
      const brightIdx = headers.indexOf("bright_ti4");
      const confIdx = headers.indexOf("confidence");
      const dateIdx = headers.indexOf("acq_date");
      const timeIdx = headers.indexOf("acq_time");
      const satIdx = headers.indexOf("satellite");
      const frpIdx = headers.indexOf("frp");

      const fires: FireData[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",");
        if (cols.length < headers.length) continue;
        fires.push({
          latitude: parseFloat(cols[latIdx]),
          longitude: parseFloat(cols[lonIdx]),
          brightness: parseFloat(cols[brightIdx]) || 0,
          confidence: cols[confIdx] || "unknown",
          acq_date: cols[dateIdx] || "",
          acq_time: cols[timeIdx] || "",
          satellite: cols[satIdx] || "",
          frp: frpIdx >= 0 ? parseFloat(cols[frpIdx]) || undefined : undefined,
        });
      }

      if (fires.length === 0) {
        return textContent("No fire detections found for the specified area and time period.");
      }

      const header = [
        `# NASA FIRMS Fire Detections`,
        `Area: ${area} | Period: last ${days} day(s)`,
        `Total detections: ${fires.length}`,
      ].join("\n");

      const text = truncateResults(
        fires,
        limit,
        (f) =>
          `Fire at ${f.latitude.toFixed(4)}, ${f.longitude.toFixed(4)}\nDate: ${f.acq_date} ${f.acq_time} | Brightness: ${f.brightness.toFixed(1)}K | Confidence: ${f.confidence}${f.frp ? ` | FRP: ${f.frp.toFixed(1)} MW` : ""} | Satellite: ${f.satellite}`,
        "fire detections"
      );

      return textContent(`${header}\n\n${text}`);
    }
  );
}

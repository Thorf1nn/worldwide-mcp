import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface UsgsFeature {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    url: string;
    tsunami: number;
    type: string;
    title: string;
  };
  geometry: {
    coordinates: [number, number, number]; // [lon, lat, depth]
  };
}

interface UsgsResponse {
  metadata?: { count: number; title: string };
  features?: UsgsFeature[];
}

export function register(server: McpServer): void {
  server.tool(
    "get_earthquakes",
    "Fetch recent earthquake data from the USGS Earthquake Hazards Program. Returns seismic events worldwide with magnitude, location, and depth.",
    {
      minMagnitude: z
        .number()
        .min(0)
        .max(10)
        .default(4.5)
        .describe("Minimum magnitude (Richter scale)"),
      days: z
        .number()
        .min(1)
        .max(30)
        .default(7)
        .describe("Number of days to look back"),
      limit: z
        .number()
        .min(1)
        .max(200)
        .default(20)
        .describe("Maximum number of earthquakes to return"),
      latitude: z.number().optional().describe("Center latitude for radius search"),
      longitude: z.number().optional().describe("Center longitude for radius search"),
      maxRadiusKm: z
        .number()
        .optional()
        .describe("Maximum radius in km from center point"),
    },
    async ({ minMagnitude, days, limit, latitude, longitude, maxRadiusKm }) => {
      const endTime = new Date().toISOString();
      const startTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const params: Record<string, string | number | undefined> = {
        format: "geojson",
        starttime: startTime,
        endtime: endTime,
        minmagnitude: minMagnitude,
        limit,
        orderby: "time",
      };

      if (latitude !== undefined && longitude !== undefined) {
        params.latitude = latitude;
        params.longitude = longitude;
        if (maxRadiusKm) params.maxradiuskm = maxRadiusKm;
      }

      const resp = await apiRequest<UsgsResponse>({
        url: "https://earthquake.usgs.gov/fdsnws/event/1/query",
        absolute: true,
        params,
        cacheTtlMs: CACHE_TTL,
      });

      if (!resp.ok) return errorContent(resp);

      const features = resp.data?.features || [];

      if (features.length === 0) {
        return textContent(
          `No earthquakes found with magnitude >= ${minMagnitude} in the last ${days} day(s).`
        );
      }

      const text = truncateResults(
        features,
        limit,
        (f) => {
          const [lon, lat, depth] = f.geometry.coordinates;
          const time = new Date(f.properties.time).toISOString();
          return `**M${f.properties.mag.toFixed(1)}** — ${f.properties.place}\nTime: ${time}\nDepth: ${depth.toFixed(1)} km | Coords: ${lat.toFixed(3)}, ${lon.toFixed(3)}${f.properties.tsunami ? " | TSUNAMI WARNING" : ""}\n${f.properties.url}`;
        },
        "earthquakes"
      );

      return textContent(
        `# USGS Earthquakes (M >= ${minMagnitude}, last ${days}d)\nTotal: ${resp.data?.metadata?.count || features.length}\n\n${text}`
      );
    }
  );
}

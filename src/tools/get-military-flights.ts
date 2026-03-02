import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, errorContent } from "../api-client.js";
import { truncateResults, textContent } from "../format.js";
import type { FlightData } from "../types.js";

const CACHE_TTL = 2 * 60 * 1000; // 2 minutes

interface OpenSkyState {
  0: string; // icao24
  1: string | null; // callsign
  2: string; // origin_country
  3: number | null; // time_position
  4: number | null; // last_contact
  5: number | null; // longitude
  6: number | null; // latitude
  7: number | null; // baro_altitude
  8: boolean; // on_ground
  9: number | null; // velocity
  10: number | null; // true_track (heading)
  11: number | null; // vertical_rate
  12: null; // sensors
  13: number | null; // geo_altitude
  14: string | null; // squawk
  15: boolean; // spi
  16: number; // position_source
}

interface OpenSkyResponse {
  time?: number;
  states?: OpenSkyState[];
}

function stateToFlight(state: OpenSkyState): FlightData {
  return {
    icao24: state[0],
    callsign: state[1]?.trim() || undefined,
    originCountry: state[2],
    lon: state[5] ?? undefined,
    lat: state[6] ?? undefined,
    altitude: state[7] ?? state[13] ?? undefined,
    velocity: state[9] ?? undefined,
    heading: state[10] ?? undefined,
    onGround: state[8],
    squawk: state[14] ?? undefined,
  };
}

export function register(server: McpServer): void {
  server.tool(
    "get_military_flights",
    "Track military and other aircraft in real-time via OpenSky Network (proxied through World Monitor). Returns ICAO24, callsign, position, altitude, speed, and heading.",
    {
      latMin: z.number().min(-90).max(90).optional().describe("Bounding box south latitude"),
      latMax: z.number().min(-90).max(90).optional().describe("Bounding box north latitude"),
      lonMin: z.number().min(-180).max(180).optional().describe("Bounding box west longitude"),
      lonMax: z.number().min(-180).max(180).optional().describe("Bounding box east longitude"),
      limit: z
        .number()
        .min(1)
        .max(200)
        .default(50)
        .describe("Maximum number of aircraft to return"),
    },
    async ({ latMin, latMax, lonMin, lonMax, limit }) => {
      const params: Record<string, string | number | undefined> = {};

      if (
        latMin !== undefined &&
        latMax !== undefined &&
        lonMin !== undefined &&
        lonMax !== undefined
      ) {
        params.lamin = latMin;
        params.lamax = latMax;
        params.lomin = lonMin;
        params.lomax = lonMax;
      }

      const resp = await apiRequest<OpenSkyResponse>({
        url: "https://opensky-network.org/api/states/all",
        absolute: true,
        params,
        cacheTtlMs: CACHE_TTL,
        timeout: 20000,
      });

      if (!resp.ok) return errorContent(resp);

      const states = resp.data?.states || [];
      const flights = states.map(stateToFlight);

      if (flights.length === 0) {
        return textContent("No aircraft found in the specified area.");
      }

      // Count by country
      const countryCounts: Record<string, number> = {};
      for (const f of flights) {
        if (f.originCountry) {
          countryCounts[f.originCountry] = (countryCounts[f.originCountry] || 0) + 1;
        }
      }

      const header = [
        `# Aircraft Tracking (OpenSky)`,
        `Timestamp: ${resp.data?.time ? new Date(resp.data.time * 1000).toISOString() : "now"}`,
        `Total aircraft: ${flights.length}`,
        "",
        "## By Country",
        ...Object.entries(countryCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([country, count]) => `- ${country}: ${count}`),
        "",
        "## Aircraft",
      ].join("\n");

      const text = truncateResults(
        flights,
        limit,
        (f) =>
          `**${f.callsign || f.icao24}** (${f.originCountry || "Unknown"})${f.lat && f.lon ? `\nPosition: ${f.lat.toFixed(3)}, ${f.lon.toFixed(3)}` : ""}${f.altitude !== undefined ? ` | Alt: ${Math.round(f.altitude)}m` : ""}${f.velocity !== undefined ? ` | Speed: ${Math.round(f.velocity)}m/s` : ""}${f.heading !== undefined ? ` | Hdg: ${Math.round(f.heading)}°` : ""}${f.onGround ? " | ON GROUND" : ""}${f.squawk ? ` | Squawk: ${f.squawk}` : ""}`,
        "aircraft"
      );

      return textContent(`${header}\n${text}`);
    }
  );
}

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { register as registerNews } from "./get-news.js";
import { register as registerWorldBrief } from "./get-world-brief.js";
import { register as registerCountryRisk } from "./get-country-risk.js";
import { register as registerSearchEvents } from "./search-events.js";
import { register as registerConflicts } from "./get-conflicts.js";
import { register as registerEarthquakes } from "./get-earthquakes.js";
import { register as registerMilitaryFlights } from "./get-military-flights.js";
import { register as registerNavalVessels } from "./get-naval-vessels.js";
import { register as registerSatelliteFires } from "./get-satellite-fires.js";
import { register as registerInternetOutages } from "./get-internet-outages.js";
import { register as registerPredictionMarkets } from "./get-prediction-markets.js";
import { register as registerEconomicIndicators } from "./get-economic-indicators.js";

export function registerAllTools(server: McpServer): void {
  // Priority 1 — Core intelligence
  registerNews(server);
  registerWorldBrief(server);
  registerCountryRisk(server);
  registerSearchEvents(server);

  // Priority 2 — Geospatial
  registerConflicts(server);
  registerEarthquakes(server);
  registerMilitaryFlights(server);
  registerNavalVessels(server);
  registerSatelliteFires(server);

  // Priority 3 — Infrastructure & markets
  registerInternetOutages(server);
  registerPredictionMarkets(server);
  registerEconomicIndicators(server);
}

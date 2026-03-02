import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { register as registerMilitaryBases } from "./military-bases.js";
import { register as registerUnderseaCables } from "./undersea-cables.js";
import { register as registerNuclearFacilities } from "./nuclear-facilities.js";

export function registerAllResources(server: McpServer): void {
  registerMilitaryBases(server);
  registerUnderseaCables(server);
  registerNuclearFacilities(server);
}

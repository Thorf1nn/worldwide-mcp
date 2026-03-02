import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function register(server: McpServer): void {
  server.resource(
    "military-bases",
    "worldmonitor://data/military-bases",
    {
      description:
        "Global military installations database with coordinates, type, branch, and operator information.",
      mimeType: "application/json",
    },
    async (uri) => {
      const dataPath = resolve(__dirname, "../../data/military-bases.json");
      const data = readFileSync(dataPath, "utf-8");
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: data,
          },
        ],
      };
    }
  );
}

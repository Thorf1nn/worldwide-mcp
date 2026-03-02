import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function register(server: McpServer): void {
  server.resource(
    "nuclear-facilities",
    "worldmonitor://data/nuclear-facilities",
    {
      description:
        "Global nuclear facilities database with coordinates, type, status, and capacity information.",
      mimeType: "application/json",
    },
    async (uri) => {
      const dataPath = resolve(__dirname, "../../data/nuclear-facilities.json");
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

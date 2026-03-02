import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function register(server: McpServer): void {
  server.resource(
    "undersea-cables",
    "worldmonitor://data/undersea-cables",
    {
      description:
        "Global undersea telecommunications cables with landing points, length, owners, and ready-for-service dates.",
      mimeType: "application/json",
    },
    async (uri) => {
      const dataPath = resolve(__dirname, "../../data/undersea-cables.json");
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

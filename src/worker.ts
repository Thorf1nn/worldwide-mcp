/**
 * Cloudflare Workers entry point for worldwide-mcp.
 *
 * Uses WebStandardStreamableHTTPServerTransport for remote MCP access.
 * Resources (military-bases, cables, nuclear) are NOT available in this mode
 * because they require filesystem access. Only tools are exposed.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { initConfigFromObject } from "./config.js";
import { registerAllTools } from "./tools/index.js";

interface Env {
  WORLDMONITOR_BASE_URL?: string;
  WORLDMONITOR_API_KEY?: string;
  WORLDMONITOR_TIMEOUT?: string;
  ACLED_ACCESS_TOKEN?: string;
  NASA_FIRMS_API_KEY?: string;
  FRED_API_KEY?: string;
  CLOUDFLARE_API_TOKEN?: string;
  DEBUG?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response(
        JSON.stringify({ status: "ok", name: "worldwide-mcp", version: "0.1.0" }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    // Only handle /mcp endpoint
    if (url.pathname !== "/mcp") {
      return new Response("Not Found", { status: 404 });
    }

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, mcp-session-id, mcp-protocol-version",
        },
      });
    }

    // Initialize config from Workers env bindings
    initConfigFromObject(env as unknown as Record<string, string | undefined>);

    // Create a new server + transport per request (stateless mode for Workers)
    const server = new McpServer({
      name: "worldwide-mcp",
      version: "0.1.0",
    });

    registerAllTools(server);

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // Stateless mode
      enableJsonResponse: true,
    });

    await server.connect(transport);

    const response = await transport.handleRequest(request);

    // Add CORS headers
    const corsResponse = new Response(response.body, response);
    corsResponse.headers.set("Access-Control-Allow-Origin", "*");

    return corsResponse;
  },
};

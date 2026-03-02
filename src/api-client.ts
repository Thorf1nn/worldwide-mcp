import { config } from "./config.js";
import { TTLCache } from "./cache.js";

const cache = new TTLCache(500);

export interface ApiClientOptions {
  /** Full URL or path relative to baseUrl (e.g. "/rss-proxy") */
  url: string;
  /** If true, `url` is treated as an absolute URL (for direct API calls) */
  absolute?: boolean;
  /** Query parameters */
  params?: Record<string, string | number | boolean | undefined>;
  /** Request timeout in ms (defaults to config.timeout) */
  timeout?: number;
  /** Cache TTL in ms. 0 = no caching */
  cacheTtlMs?: number;
  /** HTTP method (defaults to GET) */
  method?: "GET" | "POST";
  /** Request body for POST */
  body?: unknown;
  /** Additional headers */
  headers?: Record<string, string>;
}

export interface ApiResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

export async function apiRequest<T = unknown>(
  options: ApiClientOptions
): Promise<ApiResponse<T>> {
  const {
    url: rawUrl,
    absolute = false,
    params,
    timeout = config.timeout,
    cacheTtlMs = 0,
    method = "GET",
    body,
    headers: extraHeaders,
  } = options;

  // Build URL
  const url = absolute ? new URL(rawUrl) : new URL(rawUrl, config.baseUrl);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const cacheKey = `${method}:${url.toString()}`;

  // Check cache
  if (cacheTtlMs > 0) {
    const cached = cache.get<T>(cacheKey);
    if (cached !== undefined) {
      if (config.debug) console.error(`[cache hit] ${cacheKey}`);
      return { ok: true, data: cached };
    }
  }

  // Build headers
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "worldwide-mcp/0.1.0",
    ...extraHeaders,
  };
  if (config.apiKey && !absolute) {
    headers["X-API-Key"] = config.apiKey;
  }
  if (body) {
    headers["Content-Type"] = "application/json";
  }

  // Fetch with timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    if (config.debug) console.error(`[fetch] ${method} ${url.toString()}`);

    const response = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        error: `HTTP ${response.status}: ${text.slice(0, 200)}`,
        status: response.status,
      };
    }

    const contentType = response.headers.get("content-type") || "";
    let data: T;
    if (contentType.includes("application/json")) {
      data = (await response.json()) as T;
    } else {
      data = (await response.text()) as unknown as T;
    }

    // Populate cache
    if (cacheTtlMs > 0) {
      cache.set(cacheKey, data, cacheTtlMs);
    }

    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, error: `Request timed out after ${timeout}ms` };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown fetch error",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Format an ApiResponse failure as MCP error content */
export function errorContent(resp: ApiResponse) {
  return {
    content: [{ type: "text" as const, text: resp.error || "Unknown error" }],
    isError: true as const,
  };
}

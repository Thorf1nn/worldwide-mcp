export interface AppConfig {
  baseUrl: string;
  apiKey: string;
  timeout: number;
  debug: boolean;
  acledToken: string;
  acledEmail: string;
  firmsApiKey: string;
  fredApiKey: string;
  cloudflareToken: string;
}

/** Mutable config singleton — initialized by the entry point */
export let config: AppConfig = {
  baseUrl: "https://worldmonitor.app/api",
  apiKey: "",
  timeout: 15000,
  debug: false,
  acledToken: "",
  acledEmail: "",
  firmsApiKey: "",
  fredApiKey: "",
  cloudflareToken: "",
};

/** Initialize config from environment variables (Node.js) */
export function initConfigFromEnv(): void {
  config = {
    baseUrl: process.env.WORLDMONITOR_BASE_URL || "https://worldmonitor.app/api",
    apiKey: process.env.WORLDMONITOR_API_KEY || "",
    timeout: parseInt(process.env.WORLDMONITOR_TIMEOUT || "15000", 10),
    debug: process.env.DEBUG === "true",
    acledToken: process.env.ACLED_ACCESS_TOKEN || "",
    acledEmail: process.env.ACLED_EMAIL || "",
    firmsApiKey: process.env.NASA_FIRMS_API_KEY || "",
    fredApiKey: process.env.FRED_API_KEY || "",
    cloudflareToken: process.env.CLOUDFLARE_API_TOKEN || "",
  };
}

/** Initialize config from a plain object (Cloudflare Workers env bindings) */
export function initConfigFromObject(env: Record<string, string | undefined>): void {
  config = {
    baseUrl: env.WORLDMONITOR_BASE_URL || "https://worldmonitor.app/api",
    apiKey: env.WORLDMONITOR_API_KEY || "",
    timeout: parseInt(env.WORLDMONITOR_TIMEOUT || "15000", 10),
    debug: env.DEBUG === "true",
    acledToken: env.ACLED_ACCESS_TOKEN || "",
    acledEmail: env.ACLED_EMAIL || "",
    firmsApiKey: env.NASA_FIRMS_API_KEY || "",
    fredApiKey: env.FRED_API_KEY || "",
    cloudflareToken: env.CLOUDFLARE_API_TOKEN || "",
  };
}

# worldwide-mcp

MCP server exposing global intelligence data to Claude, Cursor, and any MCP-compatible client. Aggregates 150+ RSS feeds and 8 public APIs (USGS, GDELT, OpenSky, ACLED, NASA FIRMS, FRED, Cloudflare Radar, Polymarket) into 12 unified tools.

Inspired by [World Monitor](https://github.com/koala73/worldmonitor).

## Use the hosted MCP (no setup required)

The server is publicly deployed on Cloudflare Workers. Just add the URL to your MCP client:

**URL:** `https://worldwide-mcp.luca-orelli.workers.dev/mcp`

### Claude Code

```bash
claude mcp add worldwide-mcp --transport http https://worldwide-mcp.luca-orelli.workers.dev/mcp
```

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "worldwide-mcp": {
      "url": "https://worldwide-mcp.luca-orelli.workers.dev/mcp"
    }
  }
}
```

### Cursor / Other MCP clients

Use the HTTP transport with URL `https://worldwide-mcp.luca-orelli.workers.dev/mcp`.

> **Note:** 8 out of 12 tools work without any API key. The remaining 4 (`get_conflicts`, `get_satellite_fires`, `get_economic_indicators`, `get_internet_outages`) are not yet configured on the hosted instance and will return a message asking you to set up the API keys locally.

## Run locally

If you want to run your own instance with full control:

### 1. Install & build

```bash
git clone https://github.com/YOUR_USER/worldwide-mcp.git
cd worldwide-mcp
npm install
npm run build
```

### 2. (Optional) Fetch static data for MCP resources

```bash
npm run fetch-data
```

This populates the `data/` directory with military bases, undersea cables, and nuclear facilities JSON files.

### 3. Add to your MCP client

**Claude Code:**

```bash
claude mcp add worldwide-mcp node ./build/index.js
```

**Claude Desktop:**

```json
{
  "mcpServers": {
    "worldwide-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/worldwide-mcp/build/index.js"]
    }
  }
}
```

### 4. (Optional) Configure API keys

Most tools work without any configuration. For additional tools, create a `.env` file:

```bash
cp .env.example .env
```

| Variable | Required for | Description |
|----------|-------------|-------------|
| `ACLED_ACCESS_TOKEN` | `get_conflicts` | [ACLED API key](https://developer.acleddata.com/) |
| `NASA_FIRMS_API_KEY` | `get_satellite_fires` | [NASA FIRMS key](https://firms.modaps.eosdis.nasa.gov/api/area/) |
| `FRED_API_KEY` | `get_economic_indicators` | [FRED API key](https://fred.stlouisfed.org/docs/api/api_key.html) |
| `CLOUDFLARE_API_TOKEN` | `get_internet_outages` | [Cloudflare API token](https://dash.cloudflare.com/profile/api-tokens) |
| `DEBUG` | - | Enable verbose logging to stderr |

Tools missing their API key will return a helpful message with a sign-up link instead of failing silently.

## Available Tools

### Core Intelligence (no API key needed)

| Tool | Source | Description |
|------|--------|-------------|
| `get_news` | 150+ RSS feeds | Latest news filtered by category and keywords |
| `get_world_brief` | 150+ RSS feeds | Structured situation brief across key categories |
| `get_country_risk` | 150+ RSS feeds | Country risk assessment based on media activity |
| `search_events` | GDELT | Global event search with date range filtering |

### Geospatial

| Tool | Source | API key? | Description |
|------|--------|----------|-------------|
| `get_earthquakes` | USGS | No | Seismic events worldwide |
| `get_military_flights` | OpenSky Network | No | Real-time aircraft tracking |
| `get_naval_vessels` | World Monitor proxy | No | AIS vessel tracking |
| `get_prediction_markets` | Polymarket | No | Geopolitical prediction markets |
| `get_conflicts` | ACLED | Yes | Armed conflict events and political violence |
| `get_satellite_fires` | NASA FIRMS | Yes | Active fire and thermal anomaly detections |

### Infrastructure & Economics

| Tool | Source | API key? | Description |
|------|--------|----------|-------------|
| `get_internet_outages` | Cloudflare Radar | Yes | Network disruptions and shutdowns |
| `get_economic_indicators` | FRED | Yes | US economic data series (GDP, CPI, unemployment...) |

## Available Resources (local mode only)

Resources require filesystem access and are only available when running locally via stdio:

| URI | Description |
|-----|-------------|
| `worldmonitor://data/military-bases` | 220+ global military installations |
| `worldmonitor://data/undersea-cables` | Undersea telecommunications cables |
| `worldmonitor://data/nuclear-facilities` | Nuclear facilities worldwide |

## Development

```bash
npm run dev          # Watch mode (Node.js / stdio)
npm run inspect      # MCP Inspector (interactive testing)
npm run fetch-data   # Download static data files
```

## Architecture

```
                     +-----------------------------+
                     |   MCP Client (Claude, etc.) |
                     +-------------+---------------+
                                   |
                   +---------------+---------------+
                   | stdio (local) |  HTTP (remote) |
                   v               v
       +--------------+   +---------------------+
       |  index.ts    |   |  worker.ts          |
       |  (Node.js)   |   |  (Cloudflare Workers)|
       +------+-------+   +----------+----------+
              |                       |
              +-----------+-----------+
                          v
                 +------------------+
                 |   12 MCP Tools   |
                 |  + 3 Resources*  |
                 +--------+---------+
                          v
      Direct API calls (no World Monitor proxy needed):
      RSS feeds, USGS, GDELT, OpenSky, ACLED,
      NASA FIRMS, FRED, Cloudflare Radar, Polymarket

      * Resources only available in local (stdio) mode
```

## License

MIT

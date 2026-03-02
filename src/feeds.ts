/**
 * Direct RSS feed aggregation — bypasses worldmonitor.app proxy.
 * Uses the same public RSS feeds that World Monitor aggregates.
 */

import { XMLParser } from "fast-xml-parser";
import { TTLCache } from "./cache.js";
import type { RssItem } from "./types.js";

const cache = new TTLCache(200);
const FEED_CACHE_TTL = 15 * 60 * 1000; // 15 minutes
const FETCH_TIMEOUT = 8000; // 8s per feed

/** RSS feeds organized by category */
export const FEEDS: Record<string, string[]> = {
  geopolitics: [
    "https://feeds.bbci.co.uk/news/world/rss.xml",
    "https://www.theguardian.com/world/rss",
    "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
    "https://feeds.reuters.com/Reuters/worldNews",
    "https://www.aljazeera.com/xml/rss/all.xml",
  ],
  defense: [
    "https://www.defenseone.com/rss/",
    "https://breakingdefense.com/feed/",
    "https://www.thewarzone.com/feed",
    "https://news.usni.org/feed",
  ],
  tech: [
    "https://feeds.arstechnica.com/arstechnica/technology-lab",
    "https://www.theverge.com/rss/index.xml",
    "https://hnrss.org/frontpage",
    "https://techcrunch.com/feed/",
  ],
  energy: [
    "https://oilprice.com/rss/main",
    "https://www.renewableenergyworld.com/feed/",
  ],
  finance: [
    "https://www.cnbc.com/id/100003114/device/rss/rss.html",
    "https://feeds.marketwatch.com/marketwatch/topstories/",
    "https://finance.yahoo.com/news/rssindex",
  ],
  cyber: [
    "https://www.bleepingcomputer.com/feed/",
    "https://krebsonsecurity.com/feed/",
    "https://www.darkreading.com/rss.xml",
    "https://therecord.media/feed",
  ],
  climate: [
    "https://www.carbonbrief.org/feed",
    "https://insideclimatenews.org/feed",
  ],
  health: [
    "https://www.statnews.com/feed/",
    "https://rss.nytimes.com/services/xml/rss/nyt/Health.xml",
  ],
  space: [
    "https://spacenews.com/feed/",
    "https://www.space.com/feeds/all",
  ],
  nuclear: [
    "https://www.world-nuclear-news.org/rss",
  ],
  conflict: [
    "https://www.crisisgroup.org/rss.xml",
    "https://reliefweb.int/updates/rss.xml",
  ],
  diplomacy: [
    "https://www.state.gov/feed/",
    "https://news.un.org/feed/subscribe/en/news/all/rss.xml",
  ],
  intelligence: [
    "https://www.bellingcat.com/feed/",
    "https://www.rferl.org/api/",
  ],
  maritime: [
    "https://gcaptain.com/feed/",
    "https://splash247.com/feed/",
  ],
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

/** Fetch and parse a single RSS feed */
async function fetchFeed(url: string): Promise<RssItem[]> {
  const cached = cache.get<RssItem[]>(`feed:${url}`);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "worldwide-mcp/0.1.0",
        Accept: "application/rss+xml, application/xml, text/xml, application/atom+xml",
      },
    });

    if (!resp.ok) return [];

    const xml = await resp.text();
    const parsed = parser.parse(xml);

    const items: RssItem[] = [];

    // RSS 2.0
    const rssItems = parsed?.rss?.channel?.item;
    if (rssItems) {
      const arr = Array.isArray(rssItems) ? rssItems : [rssItems];
      for (const item of arr) {
        items.push({
          title: item.title || "",
          link: item.link || "",
          pubDate: item.pubDate || "",
          description: stripHtml(item.description || ""),
          source: item.source?.["#text"] || item.source || extractDomain(url),
          category: item.category || undefined,
        });
      }
    }

    // Atom
    const atomEntries = parsed?.feed?.entry;
    if (atomEntries) {
      const arr = Array.isArray(atomEntries) ? atomEntries : [atomEntries];
      for (const entry of arr) {
        const link =
          entry.link?.["@_href"] ||
          (Array.isArray(entry.link) ? entry.link[0]?.["@_href"] : entry.link) ||
          "";
        items.push({
          title: entry.title?.["#text"] || entry.title || "",
          link,
          pubDate: entry.published || entry.updated || "",
          description: stripHtml(entry.summary?.["#text"] || entry.summary || ""),
          source: extractDomain(url),
        });
      }
    }

    cache.set(`feed:${url}`, items, FEED_CACHE_TTL);
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch all feeds for a given category, or all categories */
export async function fetchNews(
  category?: string,
  limit = 25,
  search?: string
): Promise<RssItem[]> {
  const feedUrls: Array<{ url: string; category: string }> = [];

  if (category && FEEDS[category]) {
    for (const url of FEEDS[category]) {
      feedUrls.push({ url, category });
    }
  } else {
    for (const [cat, urls] of Object.entries(FEEDS)) {
      for (const url of urls) {
        feedUrls.push({ url, category: cat });
      }
    }
  }

  // Fetch all feeds concurrently
  const results = await Promise.allSettled(
    feedUrls.map(async ({ url, category: cat }) => {
      const items = await fetchFeed(url);
      return items.map((item) => ({ ...item, category: cat }));
    })
  );

  let allItems: RssItem[] = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      allItems.push(...result.value);
    }
  }

  // Sort by date (newest first)
  allItems.sort((a, b) => {
    const ta = new Date(a.pubDate).getTime();
    const tb = new Date(b.pubDate).getTime();
    if (isNaN(ta) && isNaN(tb)) return 0;
    if (isNaN(ta)) return 1;
    if (isNaN(tb)) return -1;
    return tb - ta;
  });

  // Search filter
  if (search) {
    const q = search.toLowerCase();
    allItems = allItems.filter(
      (item) =>
        item.title?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q)
    );
  }

  return allItems.slice(0, limit);
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return url;
  }
}

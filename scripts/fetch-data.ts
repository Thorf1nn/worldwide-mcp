/**
 * Fetch static data files from the World Monitor GitHub repo
 * and write them to the data/ directory.
 *
 * Usage: npx tsx scripts/fetch-data.ts
 */

import { writeFileSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__dirname, "../data");

const GITHUB_RAW_BASE =
  "https://raw.githubusercontent.com/koala73/worldmonitor/main/data";

interface DataSource {
  filename: string;
  /** Path relative to GITHUB_RAW_BASE, or absolute URL */
  url: string;
  /** Transform function to normalize the data */
  transform?: (data: unknown) => unknown;
}

const SOURCES: DataSource[] = [
  {
    filename: "military-bases.json",
    url: `${GITHUB_RAW_BASE}/military-bases.json`,
  },
  {
    filename: "undersea-cables.json",
    url: `${GITHUB_RAW_BASE}/undersea-cables.json`,
  },
  {
    filename: "nuclear-facilities.json",
    url: `${GITHUB_RAW_BASE}/nuclear-facilities.json`,
  },
];

async function fetchAndWrite(source: DataSource): Promise<void> {
  console.error(`Fetching ${source.filename} from ${source.url}...`);

  try {
    const response = await fetch(source.url);

    if (!response.ok) {
      console.error(
        `  Failed: HTTP ${response.status} for ${source.filename}`
      );

      // Try alternative paths
      const altPaths = [
        source.url.replace("/data/", "/public/data/"),
        source.url.replace("/data/", "/src/data/"),
      ];

      for (const altUrl of altPaths) {
        console.error(`  Trying alternative: ${altUrl}`);
        const altResp = await fetch(altUrl);
        if (altResp.ok) {
          const data = await altResp.json();
          const transformed = source.transform ? source.transform(data) : data;
          const outPath = resolve(DATA_DIR, source.filename);
          writeFileSync(outPath, JSON.stringify(transformed, null, 2));
          console.error(`  Success (alt): ${source.filename}`);
          return;
        }
      }

      console.error(`  Skipped: ${source.filename} (not found in any path)`);
      return;
    }

    const data = await response.json();
    const transformed = source.transform ? source.transform(data) : data;
    const outPath = resolve(DATA_DIR, source.filename);
    writeFileSync(outPath, JSON.stringify(transformed, null, 2));
    console.error(`  Success: ${source.filename} (${Array.isArray(transformed) ? transformed.length + " items" : "object"})`);
  } catch (err) {
    console.error(
      `  Error fetching ${source.filename}:`,
      err instanceof Error ? err.message : err
    );
  }
}

async function main(): Promise<void> {
  mkdirSync(DATA_DIR, { recursive: true });
  console.error("Fetching World Monitor static data...\n");

  await Promise.all(SOURCES.map(fetchAndWrite));

  console.error("\nDone. Data files written to data/");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

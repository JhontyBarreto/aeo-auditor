/**
 * Sitemap parser - extracts URLs from sitemap.xml and sitemap index files.
 */

import { fetchUrl, type FetchOptions } from "./fetcher.js";
import { verbose } from "../utils/logger.js";

/** Parse sitemap.xml and return discovered URLs */
export async function parseSitemap(
  baseUrl: string,
  options: FetchOptions,
  maxUrls: number = 200,
): Promise<string[]> {
  const origin = new URL(baseUrl).origin;
  const urls: string[] = [];

  // Try common sitemap locations
  const sitemapPaths = [
    "/sitemap.xml",
    "/sitemap_index.xml",
    "/sitemap-index.xml",
    "/wp-sitemap.xml",
  ];

  for (const path of sitemapPaths) {
    const sitemapUrl = `${origin}${path}`;
    verbose(`Checking sitemap at ${sitemapUrl}`);

    const result = await fetchUrl(sitemapUrl, options);
    if (result.statusCode !== 200) continue;

    // Check if this is a sitemap index
    if (result.body.includes("<sitemapindex")) {
      const childSitemaps = extractLocs(result.body);
      verbose(`Found sitemap index with ${childSitemaps.length} child sitemaps`);

      for (const childUrl of childSitemaps.slice(0, 5)) {
        const childResult = await fetchUrl(childUrl, options);
        if (childResult.statusCode === 200) {
          urls.push(...extractLocs(childResult.body));
          if (urls.length >= maxUrls) break;
        }
      }
    } else {
      urls.push(...extractLocs(result.body));
    }

    break; // Found a working sitemap, stop probing
  }

  verbose(`Sitemap discovery found ${urls.length} URLs`);
  return urls.slice(0, maxUrls);
}

/** Extract <loc> values from sitemap XML */
function extractLocs(xml: string): string[] {
  const urls: string[] = [];
  const locRegex = /<loc>\s*(.*?)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;

  while ((match = locRegex.exec(xml)) !== null) {
    const url = match[1]
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();

    if (url.startsWith("http")) {
      urls.push(url);
    }
  }

  return urls;
}

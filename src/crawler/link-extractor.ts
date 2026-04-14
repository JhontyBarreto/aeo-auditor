/**
 * Extract same-origin links from HTML content.
 */

import * as cheerio from "cheerio";
import { isSameOrigin, isContentUrl, normalizeUrl, resolveUrl } from "../utils/url.js";

/** Extract all same-origin content links from an HTML page */
export function extractLinks(html: string, pageUrl: string): string[] {
  const $ = cheerio.load(html);
  const links = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;

    // Skip anchors, javascript:, mailto:, tel:
    if (
      href.startsWith("#") ||
      href.startsWith("javascript:") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    ) {
      return;
    }

    try {
      const resolved = resolveUrl(pageUrl, href);
      if (isSameOrigin(pageUrl, resolved) && isContentUrl(resolved)) {
        links.add(normalizeUrl(resolved));
      }
    } catch {
      // Invalid URL, skip
    }
  });

  return Array.from(links);
}

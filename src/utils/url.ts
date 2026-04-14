/**
 * URL normalization and utility functions.
 */

/** Normalize a URL by removing trailing slashes, fragments, and sorting query params */
export function normalizeUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = "";
    // Remove trailing slash unless it's the root
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    url.searchParams.sort();
    return url.href;
  } catch {
    return raw;
  }
}

/** Check if two URLs share the same origin */
export function isSameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

/** Get the origin from a URL string */
export function getOrigin(url: string): string {
  return new URL(url).origin;
}

/** Resolve a relative URL against a base */
export function resolveUrl(base: string, relative: string): string {
  try {
    return new URL(relative, base).href;
  } catch {
    return relative;
  }
}

/** Check if a URL looks like a documentation/content page (not an asset) */
export function isContentUrl(url: string): boolean {
  const parsed = new URL(url);
  const path = parsed.pathname.toLowerCase();

  // Skip common asset extensions
  const assetExtensions = [
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp", ".avif",
    ".css", ".js", ".mjs", ".map",
    ".woff", ".woff2", ".ttf", ".eot",
    ".pdf", ".zip", ".tar", ".gz",
    ".mp4", ".mp3", ".webm", ".ogg",
    ".xml", ".rss", ".atom",
  ];

  return !assetExtensions.some((ext) => path.endsWith(ext));
}

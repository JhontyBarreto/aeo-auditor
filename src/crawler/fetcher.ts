/**
 * HTTP fetcher with retry, timeout, and rate limiting.
 */

import { verbose, warn } from "../utils/logger.js";

export interface FetchResult {
  url: string;
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  fetchTimeMs: number;
}

export interface FetchOptions {
  timeout: number;
  userAgent: string;
  accept?: string;
}

const MAX_RETRIES = 2;
const RETRY_CODES = new Set([429, 500, 502, 503, 504]);

export async function fetchUrl(
  url: string,
  options: FetchOptions,
): Promise<FetchResult> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        options.timeout,
      );

      const start = Date.now();

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": options.userAgent,
          Accept: options.accept ?? "text/html,application/xhtml+xml,text/plain,text/markdown,application/json",
        },
        redirect: "follow",
      });

      clearTimeout(timer);

      const fetchTimeMs = Date.now() - start;
      const body = await response.text();
      const contentType = response.headers.get("content-type") ?? "";

      // Convert headers to plain object
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key] = value;
      });

      const result: FetchResult = {
        url,
        statusCode: response.status,
        headers,
        body,
        contentType,
        fetchTimeMs,
      };

      if (RETRY_CODES.has(response.status) && attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * 1000;
        verbose(`Got ${response.status} from ${url}, retrying in ${delay}ms...`);
        await sleep(delay);
        continue;
      }

      return result;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt) * 1000;
        verbose(`Fetch error for ${url}: ${lastError.message}, retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  warn(`Failed to fetch ${url} after ${MAX_RETRIES + 1} attempts: ${lastError?.message}`);
  return {
    url,
    statusCode: 0,
    headers: {},
    body: "",
    contentType: "",
    fetchTimeMs: 0,
  };
}

/** Check if a URL exists (HEAD request, falls back to GET) */
export async function probeUrl(
  url: string,
  options: FetchOptions,
): Promise<{ exists: boolean; statusCode: number; headers: Record<string, string> }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeout);

    const response = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      headers: { "User-Agent": options.userAgent },
      redirect: "follow",
    });

    clearTimeout(timer);

    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });

    return {
      exists: response.status >= 200 && response.status < 400,
      statusCode: response.status,
      headers,
    };
  } catch {
    return { exists: false, statusCode: 0, headers: {} };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

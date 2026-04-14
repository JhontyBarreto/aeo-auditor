/**
 * Crawler orchestrator.
 * BFS crawl with concurrency control, depth limiting, and rate limiting.
 */

import pLimit from "p-limit";
import * as cheerio from "cheerio";
import type { AuditConfig, PageResult, HeadingNode, SiteData, RobotsDirective, JsonLdBlock } from "../types.js";
import { fetchUrl, probeUrl, type FetchOptions } from "./fetcher.js";
import { parseSitemap } from "./sitemap.js";
import { extractLinks } from "./link-extractor.js";
import { estimateTokens } from "../utils/tokens.js";
import { normalizeUrl, getOrigin } from "../utils/url.js";
import { log, verbose, progress } from "../utils/logger.js";
import { parseRobotsTxt } from "../parsers/robots.js";
import { parseLlmsTxt } from "../parsers/llms-txt.js";
import { parseSkillMd } from "../parsers/skill-md.js";
import {
  OPENAPI_PROBE_PATHS,
  SKILL_MD_PROBE_PATHS,
  AGENT_PERMISSIONS_PROBE_PATHS,
} from "../config.js";

export async function crawlSite(config: AuditConfig): Promise<SiteData> {
  const origin = getOrigin(config.url);
  const fetchOpts: FetchOptions = {
    timeout: config.timeout,
    userAgent: config.userAgent,
  };

  log(`\n  Crawling ${origin}...`);

  // Phase 1: Fetch foundational files in parallel
  const [robotsResult, llmsResult, sitemapUrls] = await Promise.all([
    fetchUrl(`${origin}/robots.txt`, fetchOpts),
    fetchUrl(`${origin}/llms.txt`, fetchOpts),
    parseSitemap(origin, fetchOpts, config.maxPages),
  ]);

  // Parse robots.txt
  let robotsDirectives: RobotsDirective[] = [];
  let robotsTxt: string | undefined;
  if (robotsResult.statusCode === 200) {
    robotsTxt = robotsResult.body;
    robotsDirectives = parseRobotsTxt(robotsResult.body);
    verbose(`Parsed robots.txt: ${robotsDirectives.length} directives`);
  }

  // Parse llms.txt
  const llmsTxt = llmsResult.statusCode === 200
    ? parseLlmsTxt(llmsResult.body)
    : undefined;

  if (llmsTxt) {
    verbose(`Found llms.txt with ${llmsTxt.entries.length} entries`);
  }

  // Phase 2: Probe for capability signaling files
  const [skillMdResult, agentPermsResults, openApiResults] = await Promise.all([
    probeMultiple(SKILL_MD_PROBE_PATHS.map((p) => `${origin}${p}`), fetchOpts),
    probeMultiple(AGENT_PERMISSIONS_PROBE_PATHS.map((p) => `${origin}${p}`), fetchOpts),
    probeMultiple(OPENAPI_PROBE_PATHS.map((p) => `${origin}${p}`), fetchOpts),
  ]);

  // Parse skill.md if found
  let skillMd = undefined;
  if (skillMdResult.found) {
    const skillResult = await fetchUrl(skillMdResult.url!, fetchOpts);
    if (skillResult.statusCode === 200) {
      skillMd = parseSkillMd(skillResult.body);
    }
  }

  // Parse agent-permissions.json if found
  let agentPermissionsJson = undefined;
  if (agentPermsResults.found) {
    const permsResult = await fetchUrl(agentPermsResults.url!, fetchOpts);
    if (permsResult.statusCode === 200) {
      try {
        agentPermissionsJson = JSON.parse(permsResult.body);
      } catch {
        verbose("agent-permissions.json exists but is not valid JSON");
      }
    }
  }

  const openApiUrls = openApiResults.found ? [openApiResults.url!] : [];

  // Phase 3: BFS crawl for content pages
  const pages = new Map<string, PageResult>();
  const visited = new Set<string>();
  const queue: Array<{ url: string; depth: number }> = [];
  const limit = pLimit(config.concurrency);

  // Seed the queue with the target URL, sitemap URLs, and llms.txt URLs
  const seedUrls = new Set<string>();
  seedUrls.add(normalizeUrl(config.url));

  for (const u of sitemapUrls) {
    seedUrls.add(normalizeUrl(u));
  }

  if (llmsTxt) {
    for (const entry of llmsTxt.entries) {
      try {
        const resolved = new URL(entry.url, origin).href;
        seedUrls.add(normalizeUrl(resolved));
      } catch {
        // skip invalid URLs
      }
    }
  }

  for (const u of seedUrls) {
    queue.push({ url: u, depth: 0 });
  }

  verbose(`Crawl queue seeded with ${queue.length} URLs`);

  let processed = 0;
  const totalTarget = Math.min(queue.length, config.maxPages);

  while (queue.length > 0 && pages.size < config.maxPages) {
    // Take a batch from the queue
    const batchSize = Math.min(
      config.concurrency,
      config.maxPages - pages.size,
      queue.length,
    );
    const batch = queue.splice(0, batchSize);

    const results = await Promise.all(
      batch.map((item) =>
        limit(async () => {
          if (visited.has(item.url) || pages.size >= config.maxPages) {
            return null;
          }
          visited.add(item.url);

          // Rate limiting delay
          if (config.delayMs > 0) {
            await sleep(config.delayMs);
          }

          const result = await fetchPage(item.url, fetchOpts);
          if (!result) return null;

          // Extract links for further crawling
          if (item.depth < config.depth) {
            const links = extractLinks(result._html, item.url);
            for (const link of links) {
              if (!visited.has(link) && !pages.has(link)) {
                queue.push({ url: link, depth: item.depth + 1 });
              }
            }
          }

          processed++;
          progress(processed, Math.max(totalTarget, processed), "pages crawled");

          const { _html, ...pageResult } = result;
          return pageResult;
        }),
      ),
    );

    for (const result of results) {
      if (result) {
        pages.set(result.url, result);
      }
    }
  }

  log(`  Crawled ${pages.size} pages`);

  return {
    baseUrl: origin,
    pages,
    robotsTxt,
    robotsDirectives,
    llmsTxt,
    skillMd,
    agentPermissionsJson,
    hasOpenApiSpec: openApiUrls.length > 0,
    openApiUrls,
    sitemapUrls,
  };
}

/** Known analytics/tracking script patterns */
const ANALYTICS_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: "Google Tag Manager", pattern: /googletagmanager\.com\/gtm\.js/i },
  { name: "Google Analytics 4", pattern: /gtag\/js\?id=G-/i },
  { name: "Google Analytics (UA)", pattern: /google-analytics\.com\/analytics\.js/i },
  { name: "Meta Pixel", pattern: /connect\.facebook\.net\/.*\/fbevents\.js/i },
  { name: "Hotjar", pattern: /static\.hotjar\.com/i },
  { name: "Segment", pattern: /cdn\.segment\.com\/analytics\.js/i },
  { name: "Mixpanel", pattern: /cdn\.mxpnl\.com/i },
  { name: "Amplitude", pattern: /cdn\.amplitude\.com/i },
  { name: "Plausible", pattern: /plausible\.io\/js/i },
  { name: "Fathom", pattern: /cdn\.usefathom\.com/i },
  { name: "Matomo", pattern: /matomo\.js/i },
  { name: "PostHog", pattern: /posthog\.js/i },
  { name: "Heap", pattern: /cdn\.heapanalytics\.com/i },
  { name: "Cookiebot", pattern: /consent\.cookiebot\.com/i },
  { name: "HubSpot", pattern: /js\.hs-scripts\.com/i },
  { name: "Intercom", pattern: /widget\.intercom\.io/i },
  { name: "Clarity", pattern: /clarity\.ms\/tag/i },
  { name: "LinkedIn Insight", pattern: /snap\.licdn\.com\/li\.lms-analytics/i },
  { name: "TikTok Pixel", pattern: /analytics\.tiktok\.com/i },
  { name: "Pinterest Tag", pattern: /s\.pinimg\.com\/ct\/core\.js/i },
];

/** Fetch and parse a single page */
async function fetchPage(
  url: string,
  options: FetchOptions,
): Promise<(PageResult & { _html: string }) | null> {
  const result = await fetchUrl(url, options);

  if (result.statusCode === 0 || result.statusCode >= 400) {
    return null;
  }

  // Only process HTML content
  if (
    !result.contentType.includes("text/html") &&
    !result.contentType.includes("text/plain") &&
    !result.contentType.includes("text/markdown")
  ) {
    return null;
  }

  const $ = cheerio.load(result.body);

  // --- Signal-to-noise ratio ---
  // Measure raw HTML token count before stripping anything
  const rawBodyText = $("body").text().replace(/\s+/g, " ").trim();
  const rawHtmlTokenCount = estimateTokens(rawBodyText);

  // --- Detect analytics scripts BEFORE removing script tags ---
  const detectedScripts: string[] = [];
  const allScriptContent: string[] = [];
  $("script").each((_, el) => {
    const src = $(el).attr("src") || "";
    const inline = $(el).html() || "";
    allScriptContent.push(src, inline);
  });
  const scriptBlob = allScriptContent.join(" ");
  for (const { name, pattern } of ANALYTICS_PATTERNS) {
    if (pattern.test(scriptBlob)) {
      detectedScripts.push(name);
    }
  }

  // --- Extract JSON-LD structured data BEFORE removing script tags ---
  const jsonLd: JsonLdBlock[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item && typeof item === "object") {
            jsonLd.push({
              type: item["@type"] ?? "unknown",
              data: item,
            });
          }
        }
      } catch {
        // malformed JSON-LD, skip
      }
    }
  });

  // --- Detect semantic wrapper elements ---
  const hasSemanticWrapper =
    $("main").length > 0 || $("article").length > 0;

  // --- Check for markdown variant ---
  let hasMarkdownVariant = false;
  let markdownVariantUrl: string | undefined;
  const mdLink = $('link[rel="alternate"][type="text/markdown"]').attr("href");
  if (mdLink) {
    hasMarkdownVariant = true;
    markdownVariantUrl = new URL(mdLink, url).href;
  }

  // Remove script, style, nav, header, footer for content text extraction
  $("script, style, noscript, nav, header, footer, .sidebar, .navigation, .breadcrumb, [role='navigation'], [role='banner'], [role='contentinfo']").remove();

  const textContent = $("body").text().replace(/\s+/g, " ").trim();
  const tokenCount = estimateTokens(textContent);

  // Signal-to-noise ratio
  const signalToNoiseRatio = rawHtmlTokenCount > 0
    ? Math.round((tokenCount / rawHtmlTokenCount) * 100) / 100
    : 1;

  // Extract headings
  const headings: HeadingNode[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const level = parseInt(el.tagName.charAt(1));
    const text = $(el).text().trim();
    if (text) {
      headings.push({ level, text });
    }
  });

  // Count tables and code blocks with language detection
  const tableCount = $("table").length;
  const codeBlockLanguages: string[] = [];
  let codeBlockCount = 0;

  $("pre code, pre, .highlight, .code-block").each((_, el) => {
    codeBlockCount++;
    // Detect language from class (e.g., language-python, hljs-javascript)
    const classes = $(el).attr("class") || "";
    const langMatch = classes.match(/(?:language-|hljs-|lang-)(\w+)/);
    if (langMatch && !codeBlockLanguages.includes(langMatch[1])) {
      codeBlockLanguages.push(langMatch[1]);
    }
  });

  // Extract first paragraph for outcome statement detection
  const firstParagraphText = $("main p, article p, .content p, body p")
    .first()
    .text()
    .trim()
    .slice(0, 500);

  // Check for outcome statements in first 500 chars (expanded patterns)
  const outcomePatterns = [
    /^(this|these|you|we|it)\s+(will|can|enable|allow|let|show|help|provide|demonstrate)/i,
    /^(learn|discover|understand|build|create|implement|configure|set up|get started)/i,
    /^(after|by the end|in this|this guide|this tutorial|this page)/i,
    /^(use|using)\s+this\s+(guide|page|doc|tutorial|reference)/i,
    /^(here|below).+(find|learn|see|discover)/i,
    /^(can be used|designed|intended|built)\s+(to|for)/i,
    /^(follow|complete|read)\s+this/i,
    /^(quickly|easily|simply)\s+(get started|set up|configure|build|create)/i,
  ];
  const hasOutcomeStatement = outcomePatterns.some((p) =>
    p.test(firstParagraphText),
  );

  // Extract meta tags
  const meta: Record<string, string> = {};
  $("meta[name], meta[property]").each((_, el) => {
    const name = $(el).attr("name") || $(el).attr("property") || "";
    const content = $(el).attr("content") || "";
    if (name && content) {
      meta[name] = content;
    }
  });

  // Extract links
  const links = extractLinks(result.body, url);

  return {
    url,
    statusCode: result.statusCode,
    contentType: result.contentType,
    tokenCount,
    rawTextLength: textContent.length,
    rawHtmlTokenCount,
    signalToNoiseRatio,
    headings,
    hasMarkdownVariant,
    markdownVariantUrl,
    hasTables: tableCount > 0,
    tableCount,
    hasCodeBlocks: codeBlockCount > 0,
    codeBlockCount,
    codeBlockLanguages,
    hasOutcomeStatement,
    firstParagraphText,
    meta,
    responseHeaders: result.headers,
    links,
    fetchTimeMs: result.fetchTimeMs,
    jsonLd,
    hasSemanticWrapper,
    detectedScripts,
    _html: result.body,
  };
}

/** Probe multiple URLs and return the first one that exists */
async function probeMultiple(
  urls: string[],
  options: FetchOptions,
): Promise<{ found: boolean; url?: string }> {
  for (const url of urls) {
    const result = await probeUrl(url, options);
    if (result.exists) {
      return { found: true, url };
    }
  }
  return { found: false };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

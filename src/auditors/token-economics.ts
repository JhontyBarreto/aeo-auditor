/**
 * Token Economics Auditor
 *
 * Checks whether content is sized appropriately for agent context windows:
 * - Individual page token counts
 * - Pages exceeding 30K token threshold
 * - Token metadata in headers/meta tags
 * - Average token count across pages
 */

import type { SiteData, CategoryResult, Finding } from "../types.js";
import { TOKEN_THRESHOLDS } from "../config.js";
import { formatTokenCount } from "../utils/tokens.js";

export function auditTokenEconomics(site: SiteData): CategoryResult {
  const findings: Finding[] = [];
  const pages = Array.from(site.pages.values()).filter(
    (p) => p.statusCode === 200,
  );

  if (pages.length === 0) {
    return {
      category: "token-economics",
      label: "Token Economics",
      score: 0,
      maxScore: 100,
      findings: [
        {
          severity: "fail",
          rule: "tokens.no-pages",
          message: "No pages were successfully crawled to audit token economics.",
        },
      ],
    };
  }

  // 1. Pages under 30K tokens (40 points)
  const oversizedPages = pages.filter(
    (p) => p.tokenCount > TOKEN_THRESHOLDS.maxPageTokens,
  );
  const oversizedRatio = oversizedPages.length / pages.length;

  let sizeScore: number;
  if (oversizedPages.length === 0) {
    sizeScore = 40;
    findings.push({
      severity: "pass",
      rule: "tokens.no-oversized-pages",
      message: `All ${pages.length} pages are under ${formatTokenCount(TOKEN_THRESHOLDS.maxPageTokens)} tokens. Agents can include any page fully in context.`,
    });
  } else if (oversizedRatio < 0.1) {
    sizeScore = 30;
    findings.push({
      severity: "warn",
      rule: "tokens.few-oversized-pages",
      message: `${oversizedPages.length}/${pages.length} pages exceed ${formatTokenCount(TOKEN_THRESHOLDS.maxPageTokens)} tokens. Agents may truncate or skip these.`,
    });
  } else {
    sizeScore = Math.max(0, 40 - Math.round(oversizedRatio * 40));
    findings.push({
      severity: "fail",
      rule: "tokens.many-oversized-pages",
      message: `${oversizedPages.length}/${pages.length} pages exceed ${formatTokenCount(TOKEN_THRESHOLDS.maxPageTokens)} tokens. Agents will likely truncate, skip, or hallucinate when processing these.`,
    });
  }

  // Report the worst offenders
  const sortedByTokens = [...oversizedPages].sort(
    (a, b) => b.tokenCount - a.tokenCount,
  );
  for (const page of sortedByTokens.slice(0, 5)) {
    findings.push({
      severity: "info",
      rule: "tokens.oversized-page-detail",
      message: `${page.url}: ${formatTokenCount(page.tokenCount)} tokens`,
      url: page.url,
      data: { tokenCount: page.tokenCount },
    });
  }

  // 2. Token metadata exposed (30 points)
  const pagesWithTokenMeta = pages.filter((p) => {
    const hasMetaTag =
      p.meta["token-count"] ||
      p.meta["ai-token-count"] ||
      p.meta["content-length-tokens"];
    const hasHeader =
      p.responseHeaders["x-token-count"] ||
      p.responseHeaders["x-content-tokens"];
    return hasMetaTag || hasHeader;
  });

  let metaScore: number;
  if (pagesWithTokenMeta.length > 0) {
    const ratio = pagesWithTokenMeta.length / pages.length;
    metaScore = Math.round(ratio * 30);
    findings.push({
      severity: ratio >= 0.5 ? "pass" : "warn",
      rule: "tokens.metadata-present",
      message: `${pagesWithTokenMeta.length}/${pages.length} pages expose token count metadata. This helps agents make informed context window decisions.`,
    });
  } else {
    metaScore = 0;
    findings.push({
      severity: "info",
      rule: "tokens.metadata-missing",
      message:
        'No pages expose token count metadata.',
      fix: 'Add <meta name="token-count" content="TOKEN_COUNT"> to each page\'s <head>, or return an X-Token-Count HTTP response header. This lets agents decide whether to fetch the full page or use a summary. Use --generate-fixes for a ready-made snippet.',
    });
  }

  // 3. Average token count (30 points)
  const totalTokens = pages.reduce((sum, p) => sum + p.tokenCount, 0);
  const avgTokens = Math.round(totalTokens / pages.length);
  const maxPage = pages.reduce(
    (max, p) => (p.tokenCount > max.tokenCount ? p : max),
    pages[0],
  );
  const minPage = pages.reduce(
    (min, p) => (p.tokenCount < min.tokenCount ? p : min),
    pages[0],
  );

  let avgScore: number;
  if (avgTokens <= TOKEN_THRESHOLDS.targetAverageTokens) {
    avgScore = 30;
    findings.push({
      severity: "pass",
      rule: "tokens.average-good",
      message: `Average page size is ${formatTokenCount(avgTokens)} tokens (target: under ${formatTokenCount(TOKEN_THRESHOLDS.targetAverageTokens)})`,
    });
  } else if (avgTokens <= TOKEN_THRESHOLDS.targetAverageTokens * 2) {
    avgScore = 15;
    findings.push({
      severity: "warn",
      rule: "tokens.average-high",
      message: `Average page size is ${formatTokenCount(avgTokens)} tokens. Target under ${formatTokenCount(TOKEN_THRESHOLDS.targetAverageTokens)} for optimal agent consumption.`,
    });
  } else {
    avgScore = 5;
    findings.push({
      severity: "fail",
      rule: "tokens.average-very-high",
      message: `Average page size is ${formatTokenCount(avgTokens)} tokens, well above the ${formatTokenCount(TOKEN_THRESHOLDS.targetAverageTokens)} target. Most agents will struggle with content this dense.`,
    });
  }

  // Summary stats
  findings.push({
    severity: "info",
    rule: "tokens.summary",
    message: `Token range: ${formatTokenCount(minPage.tokenCount)} to ${formatTokenCount(maxPage.tokenCount)}. Average: ${formatTokenCount(avgTokens)}. Total across ${pages.length} pages: ${formatTokenCount(totalTokens)}.`,
    data: {
      min: minPage.tokenCount,
      max: maxPage.tokenCount,
      average: avgTokens,
      total: totalTokens,
      pageCount: pages.length,
    },
  });

  return {
    category: "token-economics",
    label: "Token Economics",
    score: sizeScore + metaScore + avgScore,
    maxScore: 100,
    findings,
  };
}

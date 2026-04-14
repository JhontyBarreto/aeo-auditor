/**
 * UX Bridge Auditor
 *
 * Checks for features that bridge human documentation UX with agent consumption:
 * - "Copy for AI" buttons
 * - Markdown URL variants (.md suffix, ?format=markdown)
 * - Semantic HTML wrappers (<main>, <article>)
 * - <link rel="alternate" type="text/markdown"> headers
 */

import type { SiteData, CategoryResult, Finding } from "../types.js";
import { probeUrl } from "../crawler/fetcher.js";

export async function auditUxBridge(
  site: SiteData,
  fetchOptions: { timeout: number; userAgent: string },
): Promise<CategoryResult> {
  const findings: Finding[] = [];
  const pages = Array.from(site.pages.values()).filter(
    (p) => p.statusCode === 200,
  );

  if (pages.length === 0) {
    return {
      category: "ux-bridge",
      label: "UX Bridge",
      score: 0,
      maxScore: 100,
      findings: [
        {
          severity: "fail",
          rule: "ux.no-pages",
          message: "No pages were successfully crawled to audit UX bridge features.",
        },
      ],
    };
  }

  // 1. "Copy for AI" / Markdown alternate links (35 points)
  let copyForAiScore = 0;

  const pagesWithMdLink = pages.filter((p) => p.hasMarkdownVariant);
  if (pagesWithMdLink.length > 0) {
    const ratio = pagesWithMdLink.length / pages.length;
    copyForAiScore = Math.round(ratio * 35);
    findings.push({
      severity: ratio >= 0.5 ? "pass" : "warn",
      rule: "ux.markdown-alternate-links",
      message: `${pagesWithMdLink.length}/${pages.length} page(s) include <link rel="alternate" type="text/markdown"> headers.`,
    });
  } else {
    findings.push({
      severity: "info",
      rule: "ux.copy-for-ai",
      message: 'No "Copy for AI" or Markdown alternate links detected.',
      fix: 'Add a "Copy for AI" button that copies clean Markdown to the clipboard. Also add <link rel="alternate" type="text/markdown" href="..."> to page heads. Anthropic, Cloudflare, and Stripe have all shipped variants of this.',
    });
  }

  // 2. Markdown URL variants (35 points)
  let mdUrlScore = 0;
  const sampled = pages.slice(0, 5);
  let mdVariantsFound = 0;

  for (const page of sampled) {
    const mdUrl = page.url.replace(/\/?$/, ".md");
    const mdResult = await probeUrl(mdUrl, fetchOptions);

    if (mdResult.exists) {
      mdVariantsFound++;
      continue;
    }

    const formatUrl = new URL(page.url);
    formatUrl.searchParams.set("format", "md");
    const formatResult = await probeUrl(formatUrl.href, fetchOptions);

    if (formatResult.exists) {
      mdVariantsFound++;
    }
  }

  if (mdVariantsFound > 0) {
    const ratio = mdVariantsFound / sampled.length;
    mdUrlScore = Math.round(ratio * 35);

    findings.push({
      severity: ratio >= 0.5 ? "pass" : "warn",
      rule: "ux.markdown-url-variants",
      message: `${mdVariantsFound}/${sampled.length} sampled pages have Markdown URL variants (.md suffix or ?format=md).`,
    });
  } else {
    findings.push({
      severity: "fail",
      rule: "ux.markdown-url-variants-missing",
      message: "No Markdown URL variants found.",
      fix: "Make docs accessible as raw Markdown by supporting .md suffix or ?format=md query parameter. Most documentation platforms (Docusaurus, Nextra, GitBook) can be configured to serve this.",
    });
  }

  // 3. Semantic HTML structure (30 points)
  let semanticScore = 0;

  const semanticPages = pages.filter((p) => p.hasSemanticWrapper);
  const semanticRatio = semanticPages.length / pages.length;

  if (semanticRatio >= 0.7) {
    semanticScore = 30;
    findings.push({
      severity: "pass",
      rule: "ux.semantic-html",
      message: `${semanticPages.length}/${pages.length} pages use <main> or <article> wrappers. Agents can reliably isolate content from chrome.`,
    });
  } else if (semanticRatio >= 0.3) {
    semanticScore = 15;
    findings.push({
      severity: "warn",
      rule: "ux.semantic-html-partial",
      message: `Only ${semanticPages.length}/${pages.length} pages use <main> or <article> elements.`,
      fix: "Wrap your primary content in a <main> element. This gives agents a clear signal for where content starts and navigation noise ends.",
    });
  } else {
    findings.push({
      severity: "fail",
      rule: "ux.semantic-html-weak",
      message: "Most pages lack <main> or <article> wrappers. Agents include navigation noise when parsing.",
      fix: "Add <main> around your primary content area. For blog posts and articles, also use <article>. These semantic elements let agents strip everything outside the content boundary.",
    });
  }

  return {
    category: "ux-bridge",
    label: "UX Bridge",
    score: copyForAiScore + mdUrlScore + semanticScore,
    maxScore: 100,
    findings,
  };
}

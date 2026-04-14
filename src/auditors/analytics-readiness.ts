/**
 * Analytics Readiness Auditor
 *
 * Checks whether the site is prepared to track and segment AI agent traffic:
 * - Analytics tooling detection (from script tags, not just meta)
 * - Server-side tracking capability
 * - AI referral source awareness
 */

import type { SiteData, CategoryResult, Finding } from "../types.js";
import { AI_REFERRAL_SOURCES, AI_CODING_AGENT_SIGNATURES } from "../config.js";

export function auditAnalyticsReadiness(site: SiteData): CategoryResult {
  const findings: Finding[] = [];
  const pages = Array.from(site.pages.values()).filter(
    (p) => p.statusCode === 200,
  );

  // 1. Analytics tooling present (30 points)
  let analyticsScore = 0;

  // Collect all detected scripts across all pages
  const allScripts = new Set<string>();
  for (const page of pages) {
    for (const script of page.detectedScripts) {
      allScripts.add(script);
    }
  }

  // Also check meta-tag-based signals
  const metaSignals = detectMetaAnalytics(pages);
  for (const signal of metaSignals) {
    allScripts.add(signal);
  }

  if (allScripts.size > 0) {
    analyticsScore = 30;
    findings.push({
      severity: "pass",
      rule: "analytics.tooling-present",
      message: `Analytics tooling detected: ${Array.from(allScripts).join(", ")}`,
    });
  } else {
    findings.push({
      severity: "warn",
      rule: "analytics.tooling-missing",
      message: "No analytics tooling detected. Without analytics, you cannot measure AI agent traffic.",
      fix: "Install at minimum Google Analytics 4 or a privacy-friendly alternative like Plausible or Fathom. Configure custom segments for AI referral traffic sources.",
    });
  }

  // 2. Server-side tracking capability (30 points)
  let serverSideScore = 0;
  const hasServerHeaders = pages.some(
    (p) =>
      p.responseHeaders["server-timing"] !== undefined ||
      p.responseHeaders["x-request-id"] !== undefined ||
      p.responseHeaders["cf-ray"] !== undefined,
  );

  if (hasServerHeaders) {
    serverSideScore = 30;
    findings.push({
      severity: "pass",
      rule: "analytics.server-side-tracking",
      message: "Server-side tracking headers detected. These enable analytics that captures agent traffic invisible to client-side scripts.",
    });
  } else {
    serverSideScore = 10;
    findings.push({
      severity: "info",
      rule: "analytics.server-side-missing",
      message: "No server-side tracking headers detected (server-timing, x-request-id, cf-ray).",
      fix: "AI agents bypass client-side analytics entirely. Add server-side request logging that captures User-Agent strings. If using Cloudflare, Vercel, or similar, check their built-in analytics for bot traffic segments.",
    });
  }

  // 3. AI traffic awareness guidance (40 points)
  let awarenessScore = 20;

  // Check if site shows signs of AI traffic awareness
  const hasAiMeta = pages.some(
    (p) => p.meta["ai-referral"] || p.meta["ai-traffic"] || p.meta["bot-policy"],
  );

  if (hasAiMeta) {
    awarenessScore = 40;
    findings.push({
      severity: "pass",
      rule: "analytics.ai-awareness",
      message: "Site includes AI traffic-related meta tags, suggesting active monitoring.",
    });
  }

  // Provide actionable referral source list
  findings.push({
    severity: "info",
    rule: "analytics.ai-referral-sources",
    message: `Set up these AI referral sources as a custom segment in your analytics: ${AI_REFERRAL_SOURCES.join(", ")}`,
    fix: `In Google Analytics 4, create a custom segment with conditions: Source matches regex "${AI_REFERRAL_SOURCES.map((s) => s.replace(".", "\\.")).join("|")}". Name it "AI Agent Traffic" for easy filtering.`,
  });

  // Provide agent HTTP signature reference
  findings.push({
    severity: "info",
    rule: "analytics.agent-fingerprints",
    message: "Monitor server logs for these AI coding agent HTTP signatures:",
  });

  for (const [agent, signature] of Object.entries(AI_CODING_AGENT_SIGNATURES)) {
    findings.push({
      severity: "info",
      rule: "analytics.agent-signature",
      message: `${agent}: "${signature}" in User-Agent`,
      data: { agent, signature },
    });
  }

  return {
    category: "analytics-readiness",
    label: "Analytics Readiness",
    score: analyticsScore + serverSideScore + awarenessScore,
    maxScore: 100,
    findings,
  };
}

function detectMetaAnalytics(
  pages: Array<{ meta: Record<string, string> }>,
): string[] {
  const tools = new Set<string>();

  for (const page of pages) {
    if (page.meta["google-site-verification"]) tools.add("Google Search Console");
    if (page.meta["msvalidate.01"]) tools.add("Bing Webmaster Tools");
    if (page.meta["p:domain_verify"]) tools.add("Pinterest Analytics");
    if (page.meta["ahrefs-site-verification"]) tools.add("Ahrefs");
  }

  return Array.from(tools);
}

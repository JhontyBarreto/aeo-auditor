/**
 * Discovery Auditor
 *
 * Checks whether AI agents can find and access the site's content:
 * - llms.txt presence and quality
 * - robots.txt AI agent blocking
 * - agent-permissions.json
 * - AGENTS.md references
 */

import type { SiteData, CategoryResult, Finding } from "../types.js";
import { AI_AGENT_USER_AGENTS, TOKEN_THRESHOLDS } from "../config.js";
import { getBlockedAgents } from "../parsers/robots.js";
import { validateLlmsTxt } from "../parsers/llms-txt.js";
import { formatTokenCount } from "../utils/tokens.js";

export function auditDiscovery(site: SiteData): CategoryResult {
  const findings: Finding[] = [];
  let score = 0;
  const maxScore = 100;

  // 1. Check llms.txt (30 points)
  if (site.llmsTxt) {
    const validation = validateLlmsTxt(site.llmsTxt);

    if (validation.score >= 80) {
      score += 30;
      findings.push({
        severity: "pass",
        rule: "discovery.llms-txt-present",
        message: `llms.txt found with ${site.llmsTxt.entries.length} entries (${formatTokenCount(site.llmsTxt.tokenCount)} tokens)`,
      });
    } else {
      score += 15;
      findings.push({
        severity: "warn",
        rule: "discovery.llms-txt-quality",
        message: `llms.txt found but has quality issues (score: ${validation.score}/100)`,
        data: { issues: validation.issues },
      });
    }

    // Check if llms.txt is too large
    if (site.llmsTxt.tokenCount > TOKEN_THRESHOLDS.maxLlmsTxtTokens) {
      findings.push({
        severity: "warn",
        rule: "discovery.llms-txt-size",
        message: `llms.txt is ${formatTokenCount(site.llmsTxt.tokenCount)} tokens. Aim for under ${formatTokenCount(TOKEN_THRESHOLDS.maxLlmsTxtTokens)} so the index itself doesn't consume too much context.`,
      });
    }

    // Report individual validation issues
    for (const issue of validation.issues) {
      findings.push({
        severity: "info",
        rule: "discovery.llms-txt-detail",
        message: issue,
      });
    }
  } else {
    findings.push({
      severity: "fail",
      rule: "discovery.llms-txt-missing",
      message:
        "No llms.txt found. This file acts as a sitemap for AI agents, helping them discover your documentation without crawling the entire site.",
      fix: "Create a llms.txt file at your site root. Use the --generate-fixes flag to auto-generate one from your crawled pages. Format: Markdown with # Title, ## Sections, and - [Page Title](url): description entries.",
    });
  }

  // 2. Check robots.txt (40 points)
  if (site.robotsTxt) {
    const blocked = getBlockedAgents(site.robotsDirectives, AI_AGENT_USER_AGENTS);

    if (blocked.length === 0) {
      score += 40;
      findings.push({
        severity: "pass",
        rule: "discovery.robots-ai-allowed",
        message:
          "robots.txt does not block any known AI agent user-agents",
      });
    } else if (blocked.length <= 3) {
      score += 25;
      findings.push({
        severity: "warn",
        rule: "discovery.robots-some-blocked",
        message: `robots.txt blocks ${blocked.length} AI agents: ${blocked.join(", ")}`,
        data: { blockedAgents: blocked },
        fix: `Add these lines to your robots.txt:\n${blocked.map((a) => `User-agent: ${a}\nAllow: /`).join("\n\n")}`,
      });
    } else {
      score += 5;
      findings.push({
        severity: "fail",
        rule: "discovery.robots-many-blocked",
        message: `robots.txt blocks ${blocked.length} AI agents: ${blocked.join(", ")}. This makes your content invisible to most AI coding agents.`,
        data: { blockedAgents: blocked },
        fix: `Add these lines to your robots.txt:\n${blocked.map((a) => `User-agent: ${a}\nAllow: /`).join("\n\n")}`,
      });
    }
  } else {
    // No robots.txt means everything is allowed by default
    score += 40;
    findings.push({
      severity: "pass",
      rule: "discovery.robots-no-file",
      message:
        "No robots.txt found. By default, all agents can access the site.",
    });
  }

  // 3. Check agent-permissions.json (20 points)
  if (site.agentPermissionsJson) {
    score += 20;
    findings.push({
      severity: "pass",
      rule: "discovery.agent-permissions-present",
      message:
        "agent-permissions.json found. This provides granular access control for automated clients.",
    });
  } else {
    findings.push({
      severity: "info",
      rule: "discovery.agent-permissions-missing",
      message:
        "No agent-permissions.json found. This emerging spec lets you declaratively control agent access, rate limits, and preferred endpoints.",
    });
  }

  // 4. Check for sitemap (10 points)
  if (site.sitemapUrls.length > 0) {
    score += 10;
    findings.push({
      severity: "pass",
      rule: "discovery.sitemap-present",
      message: `Sitemap found with ${site.sitemapUrls.length} URLs. Agents use sitemaps as a fallback discovery mechanism.`,
    });
  } else {
    findings.push({
      severity: "info",
      rule: "discovery.sitemap-missing",
      message:
        "No sitemap.xml found. While llms.txt is the primary discovery mechanism for agents, a sitemap provides useful fallback coverage.",
    });
  }

  return {
    category: "discovery",
    label: "Discovery",
    score,
    maxScore,
    findings,
  };
}

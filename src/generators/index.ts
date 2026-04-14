/**
 * Fix generators.
 * Auto-generate AEO files based on crawled site data.
 */

import type { SiteData, GeneratedFix, PageResult } from "../types.js";
import { estimateTokens, formatTokenCount } from "../utils/tokens.js";
import { AI_AGENT_USER_AGENTS } from "../config.js";
import { getBlockedAgents } from "../parsers/robots.js";

export function generateFixes(site: SiteData): GeneratedFix[] {
  const fixes: GeneratedFix[] = [];

  // Generate llms.txt if missing
  if (!site.llmsTxt) {
    fixes.push(generateLlmsTxt(site));
  }

  // Generate skill.md if missing
  if (!site.skillMd) {
    fixes.push(generateSkillMd(site));
  }

  // Generate robots.txt fix if AI agents are blocked
  const blocked = getBlockedAgents(site.robotsDirectives, AI_AGENT_USER_AGENTS);
  if (blocked.length > 0) {
    fixes.push(generateRobotsTxtFix(blocked));
  }

  // Generate token-count meta tag snippet
  fixes.push(generateTokenMetaSnippet(site));

  return fixes;
}

/** Auto-generate llms.txt from crawled pages */
function generateLlmsTxt(site: SiteData): GeneratedFix {
  const pages = Array.from(site.pages.values())
    .filter((p) => p.statusCode === 200)
    .sort((a, b) => b.tokenCount - a.tokenCount);

  // Extract site name from homepage title or first H1
  const homepage = site.pages.get(site.baseUrl) || site.pages.get(`${site.baseUrl}/`);
  const siteName = homepage?.headings.find((h) => h.level === 1)?.text
    || homepage?.meta["og:site_name"]
    || new URL(site.baseUrl).hostname;

  // Group pages by path segments for organization
  const groups = groupPagesBySection(pages, site.baseUrl);

  let content = `# ${siteName}\n\n`;
  content += `> Documentation and resources for ${siteName}\n\n`;

  for (const [section, sectionPages] of Object.entries(groups)) {
    const heading = section === "_root" ? "Main Pages" : capitalizeSection(section);
    content += `## ${heading}\n`;

    for (const page of sectionPages) {
      const title = page.headings.find((h) => h.level === 1)?.text
        || page.meta["og:title"]
        || page.meta["title"]
        || extractTitleFromUrl(page.url);
      const description = page.meta["description"]
        || page.meta["og:description"]
        || page.firstParagraphText.slice(0, 120)
        || "";
      const path = new URL(page.url).pathname;
      const tokens = formatTokenCount(page.tokenCount);

      content += `- [${title}](${path})`;
      if (description) {
        content += `: ${description.replace(/\n/g, " ").trim()}`;
      }
      content += ` (${tokens} tokens)`;
      content += "\n";
    }

    content += "\n";
  }

  const tokenCount = estimateTokens(content);
  content += `<!-- This llms.txt is ${formatTokenCount(tokenCount)} tokens -->\n`;

  return {
    filename: "llms.txt",
    content,
    description: `Auto-generated llms.txt with ${pages.length} pages organized into ${Object.keys(groups).length} sections. Deploy to your site root at ${site.baseUrl}/llms.txt`,
  };
}

/** Auto-generate skill.md from crawled site data */
function generateSkillMd(site: SiteData): GeneratedFix {
  const pages = Array.from(site.pages.values()).filter((p) => p.statusCode === 200);
  const hostname = new URL(site.baseUrl).hostname;
  const siteName = pages[0]?.meta["og:site_name"] || hostname;

  // Infer capabilities from page content
  const capabilities: string[] = [];
  const docLinks: string[] = [];

  // Detect API documentation
  if (site.hasOpenApiSpec) {
    capabilities.push("Provides REST API with OpenAPI specification");
    docLinks.push(`- [API Reference](${site.openApiUrls[0]}): OpenAPI/Swagger specification`);
  }

  // Detect content types from pages
  const hasBlogs = pages.some((p) => p.url.includes("/blog"));
  const hasDocs = pages.some((p) => p.url.includes("/docs") || p.url.includes("/documentation"));
  const hasApi = pages.some((p) => p.url.includes("/api"));
  const hasGuides = pages.some((p) => p.url.includes("/guide") || p.url.includes("/tutorial"));

  if (hasDocs) capabilities.push("Provides developer documentation");
  if (hasApi) capabilities.push("Offers API endpoints and integration guides");
  if (hasGuides) capabilities.push("Includes step-by-step tutorials and guides");
  if (hasBlogs) capabilities.push("Publishes articles and technical content");

  // Add top pages as doc links
  const topPages = pages
    .filter((p) => p.tokenCount > 200)
    .sort((a, b) => b.tokenCount - a.tokenCount)
    .slice(0, 8);

  for (const page of topPages) {
    const title = page.headings.find((h) => h.level === 1)?.text || extractTitleFromUrl(page.url);
    const path = new URL(page.url).pathname;
    docLinks.push(`- [${title}](${path}): ${formatTokenCount(page.tokenCount)} tokens`);
  }

  if (capabilities.length === 0) {
    capabilities.push("Provides web content and resources");
  }

  let content = `---
name: ${hostname}
description: ${siteName} - ${capabilities[0].toLowerCase()}
---

## What this site provides
${capabilities.map((c) => `- ${c}`).join("\n")}

## Key documentation
${docLinks.join("\n")}

## Constraints
- Respect rate limits when fetching content
- Pages average ${formatTokenCount(Math.round(pages.reduce((s, p) => s + p.tokenCount, 0) / pages.length))} tokens each
- ${pages.length} pages available across the site
`;

  return {
    filename: "skill.md",
    content,
    description: `Auto-generated skill.md describing site capabilities. Deploy to your site root at ${site.baseUrl}/skill.md`,
  };
}

/** Generate robots.txt additions to unblock AI agents */
function generateRobotsTxtFix(blockedAgents: string[]): GeneratedFix {
  let content = "# Add these directives to your robots.txt to allow AI agent access\n";
  content += "# These agents are currently blocked:\n\n";

  for (const agent of blockedAgents) {
    content += `User-agent: ${agent}\n`;
    content += "Allow: /\n\n";
  }

  return {
    filename: "robots-txt-fix.txt",
    content,
    description: `Unblock ${blockedAgents.length} AI agents (${blockedAgents.join(", ")}) by adding these directives to your robots.txt`,
  };
}

/** Generate HTML snippet for token count meta tags */
function generateTokenMetaSnippet(site: SiteData): GeneratedFix {
  const pages = Array.from(site.pages.values()).filter((p) => p.statusCode === 200);

  let content = `<!-- Add this meta tag to each documentation page's <head> -->\n`;
  content += `<!-- Replace TOKEN_COUNT with the actual token count for each page -->\n`;
  content += `<meta name="token-count" content="TOKEN_COUNT">\n\n`;
  content += `<!-- Or add this HTTP response header server-side: -->\n`;
  content += `<!-- X-Token-Count: TOKEN_COUNT -->\n\n`;
  content += `<!-- Token counts for your current pages: -->\n`;

  for (const page of pages.sort((a, b) => b.tokenCount - a.tokenCount)) {
    const path = new URL(page.url).pathname;
    content += `<!-- ${path}: ${page.tokenCount} tokens -->\n`;
  }

  content += `\n<!-- Example server-side implementation (Node.js/Express): -->\n`;
  content += `<!--\n`;
  content += `  app.use((req, res, next) => {\n`;
  content += `    const originalSend = res.send;\n`;
  content += `    res.send = function(body) {\n`;
  content += `      if (typeof body === 'string') {\n`;
  content += `        const tokens = Math.ceil(body.length / 4);\n`;
  content += `        res.setHeader('X-Token-Count', tokens.toString());\n`;
  content += `      }\n`;
  content += `      return originalSend.call(this, body);\n`;
  content += `    };\n`;
  content += `    next();\n`;
  content += `  });\n`;
  content += `-->\n`;

  return {
    filename: "token-meta-snippet.html",
    content,
    description: "HTML meta tag and server-side middleware snippet for exposing token counts to AI agents",
  };
}

/** Group pages by their first path segment */
function groupPagesBySection(
  pages: PageResult[],
  baseUrl: string,
): Record<string, PageResult[]> {
  const groups: Record<string, PageResult[]> = {};

  for (const page of pages) {
    const path = new URL(page.url).pathname;
    const segments = path.split("/").filter(Boolean);
    const section = segments.length > 1 ? segments[0] : "_root";

    if (!groups[section]) {
      groups[section] = [];
    }
    groups[section].push(page);
  }

  // Sort: _root first, then alphabetically
  const sorted: Record<string, PageResult[]> = {};
  if (groups["_root"]) {
    sorted["_root"] = groups["_root"];
  }
  for (const key of Object.keys(groups).sort()) {
    if (key !== "_root") {
      sorted[key] = groups[key];
    }
  }

  return sorted;
}

function capitalizeSection(s: string): string {
  return s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractTitleFromUrl(url: string): string {
  const path = new URL(url).pathname;
  const last = path.split("/").filter(Boolean).pop() || "Home";
  return last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

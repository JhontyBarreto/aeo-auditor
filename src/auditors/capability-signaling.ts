/**
 * Capability Signaling Auditor
 *
 * Checks whether the site declares its capabilities in agent-readable formats:
 * - skill.md presence and quality
 * - OpenAPI/Swagger spec availability
 * - MCP server references
 * - JSON-LD structured data (parsed from page bodies)
 */

import type { SiteData, CategoryResult, Finding } from "../types.js";

export function auditCapabilitySignaling(site: SiteData): CategoryResult {
  const findings: Finding[] = [];
  const pages = Array.from(site.pages.values());

  // 1. OpenAPI/Swagger spec (35 points)
  let openApiScore = 0;
  if (site.hasOpenApiSpec) {
    openApiScore = 35;
    findings.push({
      severity: "pass",
      rule: "capability.openapi-present",
      message: `OpenAPI/Swagger spec found at: ${site.openApiUrls.join(", ")}. Agents get a machine-readable map of every endpoint.`,
    });
  } else {
    findings.push({
      severity: "info",
      rule: "capability.openapi-missing",
      message: "No OpenAPI/Swagger spec found at standard paths.",
      fix: "If you have a REST API, publish an OpenAPI spec at /openapi.json. This is the most direct way for agents to understand your endpoints without reading prose documentation.",
    });
  }

  // 2. skill.md (25 points)
  let skillScore = 0;
  if (site.skillMd) {
    const quality = assessSkillMdQuality(site.skillMd);
    skillScore = Math.round((quality.score / 100) * 25);

    if (quality.score >= 70) {
      findings.push({
        severity: "pass",
        rule: "capability.skill-md-present",
        message: `skill.md found${site.skillMd.name ? ` for "${site.skillMd.name}"` : ""} with ${site.skillMd.capabilities.length} capabilities listed`,
      });
    } else {
      findings.push({
        severity: "warn",
        rule: "capability.skill-md-partial",
        message: `skill.md found but incomplete (quality: ${quality.score}/100). ${quality.issues.join(". ")}`,
        fix: "A complete skill.md needs: name and description in frontmatter, capabilities list, required inputs, constraints/limits, and links to key documentation.",
      });
    }
  } else {
    findings.push({
      severity: "info",
      rule: "capability.skill-md-missing",
      message: "No skill.md found. This file tells agents what your product can do, mapping intentions to endpoints.",
      fix: "Create a skill.md at your site root with YAML frontmatter (name, description) and sections for capabilities, required inputs, constraints, and documentation links. The --generate-fixes flag will create a starter for you.",
    });
  }

  // 3. MCP server references (25 points)
  let mcpScore = 0;
  const mcpReferences = findMcpReferences(site);

  if (mcpReferences.length > 0) {
    mcpScore = 25;
    findings.push({
      severity: "pass",
      rule: "capability.mcp-references",
      message: `MCP (Model Context Protocol) references found in: ${mcpReferences.join(", ")}. Agents can integrate directly.`,
      data: { sources: mcpReferences },
    });
  } else {
    findings.push({
      severity: "info",
      rule: "capability.mcp-missing",
      message: "No MCP (Model Context Protocol) references found.",
      fix: "If applicable, build an MCP server for your service so agents can interact directly rather than scraping documentation. Reference it in your llms.txt and skill.md.",
    });
  }

  // 4. Structured data via JSON-LD (15 points)
  let structuredDataScore = 0;
  const allJsonLd = pages.flatMap((p) => p.jsonLd);
  const jsonLdTypes = new Set(
    allJsonLd.flatMap((b) => (Array.isArray(b.type) ? b.type : [b.type])),
  );

  const apiTypes = ["WebAPI", "Action", "SearchAction", "EntryPoint", "APIReference"];
  const hasApiSchema = apiTypes.some((t) => jsonLdTypes.has(t));
  const orgTypes = ["Organization", "WebSite", "WebPage", "SoftwareApplication", "Product"];
  const hasOrgSchema = orgTypes.some((t) => jsonLdTypes.has(t));

  if (hasApiSchema) {
    structuredDataScore = 15;
    findings.push({
      severity: "pass",
      rule: "capability.structured-data",
      message: `JSON-LD structured data includes API-related types: ${Array.from(jsonLdTypes).filter((t) => apiTypes.includes(t as string)).join(", ")}`,
    });
  } else if (allJsonLd.length > 0) {
    structuredDataScore = hasOrgSchema ? 8 : 5;
    const typeList = Array.from(jsonLdTypes).slice(0, 5).join(", ");
    findings.push({
      severity: "info",
      rule: "capability.structured-data-partial",
      message: `Found ${allJsonLd.length} JSON-LD blocks with types: ${typeList}. None include API capability types.`,
      fix: 'Add JSON-LD with @type: "WebAPI" or @type: "Action" to API documentation pages. This helps agents understand capabilities programmatically.',
    });
  } else {
    findings.push({
      severity: "info",
      rule: "capability.structured-data-missing",
      message: "No JSON-LD structured data found on any page.",
      fix: 'Add <script type="application/ld+json"> blocks with schema.org types like Organization, WebSite, WebAPI, or SoftwareApplication.',
    });
  }

  return {
    category: "capability-signaling",
    label: "Capability Signaling",
    score: openApiScore + skillScore + mcpScore + structuredDataScore,
    maxScore: 100,
    findings,
  };
}

function assessSkillMdQuality(skillMd: {
  name?: string;
  description?: string;
  capabilities: string[];
  inputs: string[];
  constraints: string[];
  docLinks: string[];
}): { score: number; issues: string[] } {
  const issues: string[] = [];
  let score = 100;

  if (!skillMd.name) { issues.push("Missing name in frontmatter"); score -= 15; }
  if (!skillMd.description) { issues.push("Missing description in frontmatter"); score -= 15; }
  if (skillMd.capabilities.length === 0) { issues.push("No capabilities listed"); score -= 30; }
  if (skillMd.inputs.length === 0) { issues.push("No required inputs listed"); score -= 15; }
  if (skillMd.constraints.length === 0) { issues.push("No constraints/limits listed"); score -= 10; }
  if (skillMd.docLinks.length === 0) { issues.push("No documentation links"); score -= 15; }

  return { score: Math.max(0, score), issues };
}

function findMcpReferences(site: SiteData): string[] {
  const refs: string[] = [];
  const mcpPattern = /\bmcp\b|model\s+context\s+protocol/i;

  if (site.llmsTxt?.rawContent && mcpPattern.test(site.llmsTxt.rawContent)) {
    refs.push("llms.txt");
  }
  if (site.skillMd?.rawContent && mcpPattern.test(site.skillMd.rawContent)) {
    refs.push("skill.md");
  }

  // Check page content (JSON-LD and meta)
  for (const page of site.pages.values()) {
    for (const block of page.jsonLd) {
      if (JSON.stringify(block.data).toLowerCase().includes("mcp")) {
        refs.push(page.url);
        break;
      }
    }
  }

  return [...new Set(refs)];
}

/**
 * Content Structure Auditor
 *
 * Checks whether page content is structured for agent consumption:
 * - Heading hierarchy (consistent, no skipped levels)
 * - Markdown variant availability
 * - Outcome statements in first paragraph
 * - Code examples present with language tags
 * - Tables used for structured data
 * - Signal-to-noise ratio
 * - Semantic HTML wrappers
 */

import type { SiteData, CategoryResult, Finding, PageResult } from "../types.js";

export function auditContentStructure(site: SiteData): CategoryResult {
  const findings: Finding[] = [];
  const pages = Array.from(site.pages.values()).filter(
    (p) => p.statusCode === 200,
  );

  if (pages.length === 0) {
    return {
      category: "content-structure",
      label: "Content Structure",
      score: 0,
      maxScore: 100,
      findings: [
        {
          severity: "fail",
          rule: "content.no-pages",
          message: "No pages were successfully crawled to audit content structure.",
        },
      ],
    };
  }

  // 1. Heading hierarchy (20 points)
  const headingResults = pages.map((p) => analyzeHeadings(p));
  const goodHeadings = headingResults.filter((r) => r.isGood).length;
  const headingRatio = goodHeadings / pages.length;
  const headingScore = Math.round(headingRatio * 20);

  if (headingRatio >= 0.8) {
    findings.push({
      severity: "pass",
      rule: "content.heading-hierarchy",
      message: `${goodHeadings}/${pages.length} pages have proper heading hierarchy (no skipped levels, single H1)`,
    });
  } else {
    findings.push({
      severity: headingRatio >= 0.5 ? "warn" : "fail",
      rule: "content.heading-hierarchy",
      message: `Only ${goodHeadings}/${pages.length} pages have proper heading hierarchy. Agents rely on headings to parse document structure.`,
      fix: "Ensure each page has exactly one H1, and headings descend without skipping levels (H1 > H2 > H3, never H1 > H3).",
    });

    const badPages = headingResults.filter((r) => !r.isGood).slice(0, 3);
    for (const bad of badPages) {
      findings.push({
        severity: "info",
        rule: "content.heading-hierarchy-detail",
        message: `${bad.url}: ${bad.issues.join("; ")}`,
        url: bad.url,
      });
    }
  }

  // 2. Markdown availability (20 points)
  const mdPages = pages.filter((p) => p.hasMarkdownVariant);
  const mdRatio = mdPages.length / pages.length;
  const mdScore = Math.round(mdRatio * 20);

  if (mdRatio >= 0.5) {
    findings.push({
      severity: "pass",
      rule: "content.markdown-available",
      message: `${mdPages.length}/${pages.length} pages offer a Markdown variant. Agents process Markdown with much lower token overhead than HTML.`,
    });
  } else {
    findings.push({
      severity: mdRatio > 0 ? "warn" : "fail",
      rule: "content.markdown-available",
      message: `${mdRatio > 0 ? `Only ${mdPages.length}` : "No"}/${pages.length} pages offer Markdown variants.`,
      fix: 'Add <link rel="alternate" type="text/markdown" href="/page.md"> to HTML heads, and serve clean Markdown at .md URLs or via ?format=md query parameter.',
    });
  }

  // 3. Outcome statements (15 points)
  const outcomePages = pages.filter((p) => p.hasOutcomeStatement);
  const outcomeRatio = outcomePages.length / pages.length;
  const outcomeScore = Math.round(outcomeRatio * 15);

  if (outcomeRatio >= 0.6) {
    findings.push({
      severity: "pass",
      rule: "content.outcome-statements",
      message: `${outcomePages.length}/${pages.length} pages lead with an outcome statement in the first paragraph.`,
    });
  } else {
    findings.push({
      severity: outcomeRatio >= 0.3 ? "warn" : "fail",
      rule: "content.outcome-statements",
      message: `Only ${outcomePages.length}/${pages.length} pages have outcome statements. The first 500 tokens should answer: what is this, what can it do, what do I need?`,
      fix: 'Start each page with an action-oriented sentence: "This guide shows you how to...", "Use this API to...", "Learn how to configure..."',
    });
  }

  // 4. Code examples (10 points)
  const codePages = pages.filter((p) => p.hasCodeBlocks);
  const codeRatio = codePages.length / pages.length;
  const codeScore = Math.round(codeRatio * 10);

  if (codeRatio >= 0.4) {
    findings.push({
      severity: "pass",
      rule: "content.code-examples",
      message: `${codePages.length}/${pages.length} pages contain code examples`,
    });
  } else {
    findings.push({
      severity: "info",
      rule: "content.code-examples",
      message: `Only ${codePages.length}/${pages.length} pages have code examples. Code blocks immediately following prose claims improve agent comprehension.`,
    });
  }

  // Check for language tags on code blocks
  const allLangs = new Set(pages.flatMap((p) => p.codeBlockLanguages));
  const totalCodeBlocks = pages.reduce((s, p) => s + p.codeBlockCount, 0);
  const taggedBlocks = pages.reduce((s, p) => s + p.codeBlockLanguages.length, 0);

  if (totalCodeBlocks > 0 && taggedBlocks < totalCodeBlocks * 0.5) {
    findings.push({
      severity: "info",
      rule: "content.code-language-tags",
      message: `Only ${taggedBlocks}/${totalCodeBlocks} code blocks have language tags. Add language identifiers (e.g., \`\`\`python) so agents know which language the example uses.`,
    });
  } else if (allLangs.size > 0) {
    findings.push({
      severity: "pass",
      rule: "content.code-language-tags",
      message: `Code blocks use language tags: ${Array.from(allLangs).join(", ")}`,
    });
  }

  // 5. Tables for structured data (10 points)
  const tablePages = pages.filter((p) => p.hasTables);
  const tableRatio = tablePages.length / pages.length;
  const tableScore = Math.round(tableRatio * 10);

  if (tableRatio >= 0.3) {
    findings.push({
      severity: "pass",
      rule: "content.tables-used",
      message: `${tablePages.length}/${pages.length} pages use tables for structured data.`,
    });
  } else {
    findings.push({
      severity: "info",
      rule: "content.tables-used",
      message: `Only ${tablePages.length}/${pages.length} pages use tables. For API parameters and configuration options, tables compress better than prose.`,
    });
  }

  // 6. Signal-to-noise ratio (15 points)
  const avgSnr = pages.reduce((s, p) => s + p.signalToNoiseRatio, 0) / pages.length;
  const snrPct = Math.round(avgSnr * 100);
  const noisePct = 100 - snrPct;
  let snrScore: number;

  if (avgSnr >= 0.7) {
    snrScore = 15;
    findings.push({
      severity: "pass",
      rule: "content.signal-to-noise",
      message: `Signal-to-noise ratio: ${snrPct}% content, ${noisePct}% noise (navigation, chrome, sidebars). Clean pages.`,
    });
  } else if (avgSnr >= 0.5) {
    snrScore = 8;
    findings.push({
      severity: "warn",
      rule: "content.signal-to-noise",
      message: `Signal-to-noise ratio: ${snrPct}% content, ${noisePct}% noise. Agents are wasting ~${noisePct}% of token budget on navigation chrome and non-content elements.`,
      fix: "Reduce navigation noise by using semantic HTML (<main>, <article>) and serving Markdown variants that strip boilerplate.",
    });
  } else {
    snrScore = 3;
    findings.push({
      severity: "fail",
      rule: "content.signal-to-noise",
      message: `Signal-to-noise ratio: only ${snrPct}% content, ${noisePct}% noise. More than half the tokens agents consume are navigation, sidebars, and footers.`,
      fix: "Wrap primary content in <main> or <article> tags. Serve Markdown variants. Consider adding an API endpoint that returns just the content body.",
    });
  }

  // 7. Semantic HTML wrappers (10 points)
  const semanticPages = pages.filter((p) => p.hasSemanticWrapper);
  const semanticRatio = semanticPages.length / pages.length;
  const semanticScore = Math.round(semanticRatio * 10);

  if (semanticRatio >= 0.7) {
    findings.push({
      severity: "pass",
      rule: "content.semantic-html",
      message: `${semanticPages.length}/${pages.length} pages use <main> or <article> wrappers. Agents can reliably extract the content area.`,
    });
  } else {
    findings.push({
      severity: semanticRatio >= 0.3 ? "warn" : "fail",
      rule: "content.semantic-html",
      message: `Only ${semanticPages.length}/${pages.length} pages use <main> or <article> wrappers.`,
      fix: "Wrap your primary content in a <main> element. This gives agents a clear boundary for content extraction and reduces noise.",
    });
  }

  const score = headingScore + mdScore + outcomeScore + codeScore + tableScore + snrScore + semanticScore;

  return {
    category: "content-structure",
    label: "Content Structure",
    score,
    maxScore: 100,
    findings,
  };
}

function analyzeHeadings(page: PageResult): {
  url: string;
  isGood: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  const { headings, url } = page;

  if (headings.length === 0) {
    return { url, isGood: false, issues: ["No headings found"] };
  }

  const h1Count = headings.filter((h) => h.level === 1).length;
  if (h1Count === 0) {
    issues.push("Missing H1 heading");
  } else if (h1Count > 1) {
    issues.push(`Multiple H1 headings (${h1Count})`);
  }

  for (let i = 1; i < headings.length; i++) {
    const prev = headings[i - 1].level;
    const curr = headings[i].level;
    if (curr > prev + 1) {
      issues.push(`Skipped heading level: H${prev} -> H${curr}`);
      break;
    }
  }

  return { url, isGood: issues.length === 0, issues };
}

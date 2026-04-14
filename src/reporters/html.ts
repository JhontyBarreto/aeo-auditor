/**
 * HTML reporter.
 * Generates a self-contained HTML report with inline CSS, fix previews, and signal-to-noise data.
 */

import { writeFile } from "node:fs/promises";
import type { AuditReport, CategoryResult, Finding, GeneratedFix } from "../types.js";
import { formatTokenCount } from "../utils/tokens.js";
import { log } from "../utils/logger.js";

export async function reportHtml(
  report: AuditReport,
  outputPath: string,
): Promise<void> {
  const html = generateHtml(report);
  await writeFile(outputPath, html, "utf-8");
  log(`\n  HTML report written to ${outputPath}`);
}

function generateHtml(report: AuditReport): string {
  const gradeColor = getGradeColor(report.grade);
  const avgSnr = report.pageResults.length > 0
    ? Math.round(report.pageResults.filter(p => p.statusCode === 200).reduce((s, p) => s + p.signalToNoiseRatio, 0) / report.pageResults.filter(p => p.statusCode === 200).length * 100)
    : 0;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AEO Audit Report - ${esc(report.target)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0d1117; color: #c9d1d9; line-height: 1.6; padding: 2rem; }
    .container { max-width: 960px; margin: 0 auto; }
    h1 { font-size: 1.8rem; color: #f0f6fc; margin-bottom: 0.25rem; }
    h2 { font-size: 1.3rem; color: #f0f6fc; margin: 2rem 0 1rem; border-bottom: 1px solid #21262d; padding-bottom: 0.5rem; }
    h3 { font-size: 1.1rem; color: #f0f6fc; margin-bottom: 0.75rem; }
    .meta { color: #8b949e; font-size: 0.9rem; margin-bottom: 2rem; }
    .score-card { display: flex; align-items: center; gap: 2rem; background: #161b22; border: 1px solid #30363d; border-radius: 12px; padding: 2rem; margin-bottom: 1rem; }
    .grade { font-size: 4rem; font-weight: 800; color: ${gradeColor}; min-width: 100px; text-align: center; }
    .score-details { flex: 1; }
    .score-number { font-size: 2rem; font-weight: 700; color: #f0f6fc; }
    .score-label { color: #8b949e; }
    .bar-track { background: #21262d; border-radius: 4px; height: 8px; margin-top: 0.5rem; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 4px; }
    .stats-row { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
    .stat-card { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 1rem 1.25rem; flex: 1; min-width: 140px; }
    .stat-value { font-size: 1.5rem; font-weight: 700; }
    .stat-label { font-size: 0.8rem; color: #8b949e; }
    .categories { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
    .category-card { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 1.25rem; }
    .category-name { font-weight: 600; color: #f0f6fc; margin-bottom: 0.5rem; }
    .category-score { font-size: 1.5rem; font-weight: 700; }
    .finding { padding: 0.6rem 0; border-bottom: 1px solid #21262d; }
    .finding:last-child { border-bottom: none; }
    .finding-header { display: flex; gap: 0.75rem; align-items: flex-start; }
    .severity { font-size: 0.7rem; font-weight: 600; padding: 2px 8px; border-radius: 12px; white-space: nowrap; text-transform: uppercase; }
    .severity-pass { background: #0d3320; color: #3fb950; }
    .severity-info { background: #0c2d6b; color: #58a6ff; }
    .severity-warn { background: #3d2e00; color: #d29922; }
    .severity-fail { background: #3d1418; color: #f85149; }
    .finding-message { flex: 1; font-size: 0.9rem; }
    .fix-block { margin: 0.5rem 0 0.25rem 2.5rem; padding: 0.6rem 1rem; background: #0c2d6b22; border-left: 3px solid #58a6ff; border-radius: 0 4px 4px 0; font-size: 0.85rem; color: #79c0ff; white-space: pre-wrap; font-family: monospace; }
    .token-table { width: 100%; border-collapse: collapse; margin-top: 1rem; font-size: 0.9rem; }
    .token-table th, .token-table td { padding: 0.5rem 1rem; text-align: left; border-bottom: 1px solid #21262d; }
    .token-table th { color: #8b949e; font-size: 0.8rem; font-weight: 500; }
    .token-high { color: #f85149; }
    .token-med { color: #d29922; }
    .token-low { color: #3fb950; }
    .fix-file { background: #161b22; border: 1px solid #30363d; border-radius: 8px; margin-bottom: 1rem; overflow: hidden; }
    .fix-file-header { padding: 0.75rem 1rem; background: #21262d; display: flex; justify-content: space-between; align-items: center; }
    .fix-file-name { font-weight: 600; color: #58a6ff; }
    .fix-file-desc { font-size: 0.85rem; color: #8b949e; }
    .fix-file-content { padding: 1rem; font-family: 'Fira Code', 'Cascadia Code', monospace; font-size: 0.8rem; white-space: pre-wrap; overflow-x: auto; max-height: 400px; overflow-y: auto; color: #c9d1d9; background: #0d1117; }
    .copy-btn { background: #21262d; border: 1px solid #30363d; color: #c9d1d9; padding: 4px 12px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; }
    .copy-btn:hover { background: #30363d; }
    .footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #21262d; color: #8b949e; font-size: 0.85rem; }
    @media (max-width: 600px) { .score-card { flex-direction: column; text-align: center; } .stats-row { flex-direction: column; } }
    @media print { body { background: #fff; color: #1a1a1a; } }
  </style>
</head>
<body>
  <div class="container">
    <h1>AEO Audit Report</h1>
    <div class="meta">
      ${esc(report.target)} &bull; ${report.pagesAudited} pages &bull; ${(report.duration / 1000).toFixed(1)}s &bull; ${new Date(report.timestamp).toLocaleDateString()}
    </div>

    <div class="score-card">
      <div class="grade">${report.grade}</div>
      <div class="score-details">
        <div class="score-number">${report.overallScore}/100</div>
        <div class="score-label">Overall AEO Score</div>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${report.overallScore}%; background: ${gradeColor};"></div>
        </div>
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-value">${report.pagesAudited}</div>
        <div class="stat-label">Pages Audited</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${avgSnr}%</div>
        <div class="stat-label">Signal:Noise</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${formatTokenCount(report.pageResults.reduce((s, p) => s + p.tokenCount, 0))}</div>
        <div class="stat-label">Total Tokens</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${report.categories.flatMap(c => c.findings).filter(f => f.severity === 'fail').length}</div>
        <div class="stat-label">Failures</div>
      </div>
    </div>

    <h2>Category Scores</h2>
    <div class="categories">
      ${report.categories.map(renderCategoryCard).join("\n")}
    </div>

    <h2>Detailed Findings</h2>
    ${report.categories.map(renderFindingGroup).join("\n")}

    <h2>Page Analysis</h2>
    ${renderTokenTable(report)}

    ${report.generatedFixes && report.generatedFixes.length > 0 ? renderGeneratedFixes(report.generatedFixes) : ""}

    <div class="footer">
      Generated by AEO Auditor v${report.version} on ${report.timestamp}
    </div>
  </div>

  <script>
    function copyFix(id) {
      const el = document.getElementById(id);
      if (el) {
        navigator.clipboard.writeText(el.textContent || '');
        const btn = el.parentElement.querySelector('.copy-btn');
        if (btn) { btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = 'Copy', 2000); }
      }
    }
  </script>
</body>
</html>`;
}

function renderCategoryCard(cat: CategoryResult): string {
  const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
  const color = pct >= 80 ? "#3fb950" : pct >= 60 ? "#d29922" : pct >= 40 ? "#d29922" : "#f85149";
  const fails = cat.findings.filter(f => f.severity === "fail").length;
  const warns = cat.findings.filter(f => f.severity === "warn").length;
  const passes = cat.findings.filter(f => f.severity === "pass").length;

  return `<div class="category-card">
    <div class="category-name">${esc(cat.label)}</div>
    <div class="category-score" style="color: ${color}">${pct}%</div>
    <div class="bar-track"><div class="bar-fill" style="width: ${pct}%; background: ${color};"></div></div>
    <div style="margin-top: 0.5rem; font-size: 0.8rem; color: #8b949e;">
      ${passes > 0 ? `<span style="color: #3fb950">${passes} passed</span> ` : ""}
      ${warns > 0 ? `<span style="color: #d29922">${warns} warnings</span> ` : ""}
      ${fails > 0 ? `<span style="color: #f85149">${fails} failed</span>` : ""}
    </div>
  </div>`;
}

function renderFindingGroup(cat: CategoryResult): string {
  const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
  const sorted = [...cat.findings].sort((a, b) => {
    const order = { fail: 0, warn: 1, pass: 2, info: 3 };
    return order[a.severity] - order[b.severity];
  });

  return `<div style="margin-bottom: 2rem;">
    <h3>${esc(cat.label)} <span style="color: #8b949e; font-weight: 400;">(${pct}%)</span></h3>
    ${sorted.map(renderFinding).join("\n")}
  </div>`;
}

function renderFinding(finding: Finding): string {
  const fixHtml = finding.fix
    ? `<div class="fix-block">${esc(finding.fix)}</div>`
    : "";

  return `<div class="finding">
    <div class="finding-header">
      <span class="severity severity-${finding.severity}">${finding.severity}</span>
      <span class="finding-message">${esc(finding.message)}</span>
    </div>
    ${fixHtml}
  </div>`;
}

function renderTokenTable(report: AuditReport): string {
  const pages = report.pageResults
    .filter(p => p.statusCode === 200)
    .sort((a, b) => b.tokenCount - a.tokenCount)
    .slice(0, 20);

  if (pages.length === 0) return "<p>No pages to display.</p>";

  const rows = pages.map(p => {
    const tokenCls = p.tokenCount > 30000 ? "token-high" : p.tokenCount > 15000 ? "token-med" : "token-low";
    const snr = Math.round(p.signalToNoiseRatio * 100);
    const snrCls = snr >= 70 ? "token-low" : snr >= 50 ? "token-med" : "token-high";

    return `<tr>
      <td class="${tokenCls}">${formatTokenCount(p.tokenCount)}</td>
      <td class="${snrCls}">${snr}%</td>
      <td>${p.jsonLd.length > 0 ? '<span style="color: #3fb950">Yes</span>' : '<span style="color: #8b949e">No</span>'}</td>
      <td>${p.hasSemanticWrapper ? '<span style="color: #3fb950">Yes</span>' : '<span style="color: #8b949e">No</span>'}</td>
      <td style="word-break: break-all; font-size: 0.8rem;">${esc(p.url)}</td>
    </tr>`;
  }).join("\n");

  return `<table class="token-table">
    <thead><tr><th>Tokens</th><th>S:N</th><th>JSON-LD</th><th>Semantic</th><th>URL</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderGeneratedFixes(fixes: GeneratedFix[]): string {
  const fixBlocks = fixes.map((fix, i) => `
    <div class="fix-file">
      <div class="fix-file-header">
        <div>
          <span class="fix-file-name">${esc(fix.filename)}</span>
          <div class="fix-file-desc">${esc(fix.description)}</div>
        </div>
        <button class="copy-btn" onclick="copyFix('fix-${i}')">Copy</button>
      </div>
      <div class="fix-file-content" id="fix-${i}">${esc(fix.content)}</div>
    </div>
  `).join("\n");

  return `<h2>Generated Fix Files</h2>
    <p style="color: #8b949e; margin-bottom: 1rem;">These files were auto-generated based on your crawled site data. Review and deploy them to improve your AEO score.</p>
    ${fixBlocks}`;
}

function getGradeColor(grade: string): string {
  if (grade === "A+" || grade === "A") return "#3fb950";
  if (grade === "B") return "#d29922";
  if (grade === "C") return "#e3b341";
  return "#f85149";
}

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * AEO Auditor - Programmatic API
 *
 * Audit any website for AI agent readiness.
 */

import { writeFile } from "node:fs/promises";
import type { AuditConfig, AuditReport, ComparisonReport } from "./types.js";
import { DEFAULT_CONFIG } from "./config.js";
import { crawlSite } from "./crawler/index.js";
import { runAuditors } from "./auditors/index.js";
import { buildReport } from "./scoring/index.js";
import { generateFixes } from "./generators/index.js";
import { saveToHistory, loadHistory, reportHistory } from "./history.js";
import { setVerbose, log } from "./utils/logger.js";
import { reportConsole } from "./reporters/console.js";
import { reportJson } from "./reporters/json.js";
import { reportHtml } from "./reporters/html.js";

const VERSION = "0.2.0";

/** Run a full AEO audit on a URL */
export async function audit(
  url: string,
  options: Partial<Omit<AuditConfig, "url">> = {},
): Promise<AuditReport> {
  const config: AuditConfig = {
    ...DEFAULT_CONFIG,
    ...options,
    url,
  };

  setVerbose(config.verbose);

  const startTime = Date.now();

  // Phase 1: Crawl the site
  const siteData = await crawlSite(config);

  // Phase 2: Run auditors
  const categoryResults = await runAuditors(siteData, config);

  // Phase 3: Build report
  const report = buildReport(
    url,
    categoryResults,
    siteData.pages,
    startTime,
    VERSION,
  );

  // Phase 4: Generate fixes if requested
  if (config.generateFixes) {
    const fixes = generateFixes(siteData);
    report.generatedFixes = fixes;

    // Write fix files to disk
    for (const fix of fixes) {
      await writeFile(fix.filename, fix.content, "utf-8");
      log(`  Generated: ${fix.filename}`);
    }
  }

  // Phase 5: Load history for trend comparison
  const historyPath = config.historyPath ?? ".aeo-history.json";
  const history = await loadHistory(historyPath);
  if (history.length > 0) {
    report.history = history;
  }

  // Save current result to history
  await saveToHistory(report, historyPath);

  return report;
}

/** Run audit and output the report */
export async function auditAndReport(
  url: string,
  options: Partial<Omit<AuditConfig, "url">> = {},
): Promise<AuditReport> {
  const report = await audit(url, options);

  const output = options.output ?? "console";

  switch (output) {
    case "console":
      reportConsole(report);
      // Show history trend if available
      if (report.history && report.history.length > 0) {
        reportHistory(report, report.history);
      }
      break;
    case "json":
      await reportJson(report, options.outputPath);
      break;
    case "html":
      await reportHtml(
        report,
        options.outputPath ?? "aeo-report.html",
      );
      break;
  }

  return report;
}

// Re-export for programmatic use
export { compareSites, reportComparison } from "./compare.js";
export { generateFixes } from "./generators/index.js";

export type {
  AuditConfig,
  AuditReport,
  ComparisonReport,
  CategoryResult,
  Finding,
  PageResult,
  GeneratedFix,
} from "./types.js";

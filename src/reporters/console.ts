/**
 * Console reporter.
 * Outputs a colored, formatted report to the terminal with actionable fixes.
 */

import chalk from "chalk";
import type { AuditReport, CategoryResult, Finding, GeneratedFix } from "../types.js";
import { formatTokenCount } from "../utils/tokens.js";

export function reportConsole(report: AuditReport): void {
  const { overallScore, grade, categories, target, pagesAudited, duration } =
    report;

  // Header
  console.log("");
  console.log(chalk.bold("  AEO Audit Report"));
  console.log(chalk.dim(`  ${target}`));
  console.log(
    chalk.dim(
      `  ${pagesAudited} pages audited in ${(duration / 1000).toFixed(1)}s`,
    ),
  );
  console.log("");

  // Overall score
  const gradeColor = getGradeColor(grade);
  console.log(
    `  Overall Score: ${gradeColor(chalk.bold(`${overallScore}/100`))} ${gradeColor(chalk.bold(`(${grade})`))}`,
  );
  console.log(`  ${renderBar(overallScore, 40)}`);
  console.log("");

  // Signal-to-noise summary
  const pagesWithSnr = report.pageResults.filter((p) => p.statusCode === 200 && p.signalToNoiseRatio > 0);
  if (pagesWithSnr.length > 0) {
    const avgSnr = Math.round(
      (pagesWithSnr.reduce((s, p) => s + p.signalToNoiseRatio, 0) / pagesWithSnr.length) * 100,
    );
    const noiseColor = avgSnr >= 70 ? chalk.green : avgSnr >= 50 ? chalk.yellow : chalk.red;
    console.log(
      `  Signal:Noise: ${noiseColor(`${avgSnr}% content`)} / ${chalk.dim(`${100 - avgSnr}% noise`)}`,
    );
    console.log("");
  }

  // Category breakdown
  console.log(chalk.bold("  Category Scores"));
  console.log(chalk.dim("  " + "-".repeat(60)));

  for (const cat of categories) {
    const normalizedScore =
      cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
    const color = getScoreColor(normalizedScore);

    console.log(
      `  ${cat.label.padEnd(24)} ${color(String(normalizedScore).padStart(3))}% ${renderBar(normalizedScore, 25)}`,
    );
  }

  console.log("");

  // Detailed findings per category
  for (const cat of categories) {
    const normalizedScore =
      cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;

    console.log(
      chalk.bold(`  ${cat.label}`) + chalk.dim(` (${normalizedScore}%)`),
    );

    const sortedFindings = sortFindings(cat.findings);
    for (const finding of sortedFindings) {
      const icon = getSeverityIcon(finding.severity);
      const color = getSeverityColor(finding.severity);
      console.log(`    ${icon} ${color(finding.message)}`);

      // Show actionable fix for failures and warnings
      if (finding.fix && (finding.severity === "fail" || finding.severity === "warn")) {
        const fixLines = finding.fix.split("\n");
        for (const line of fixLines) {
          console.log(`      ${chalk.cyan(">")} ${chalk.dim(line)}`);
        }
      }
    }

    console.log("");
  }

  // Token summary table
  const tokenPages = report.pageResults
    .filter((p) => p.statusCode === 200)
    .sort((a, b) => b.tokenCount - a.tokenCount)
    .slice(0, 10);

  if (tokenPages.length > 0) {
    console.log(chalk.bold("  Top Pages by Token Count"));
    console.log(chalk.dim("  " + "-".repeat(70)));
    console.log(
      chalk.dim(`    ${"Tokens".padStart(7)}  ${"S:N".padStart(4)}  URL`),
    );

    for (const page of tokenPages) {
      const tokens = formatTokenCount(page.tokenCount);
      const snr = Math.round(page.signalToNoiseRatio * 100) + "%";
      const tokenColor = page.tokenCount > 30000 ? chalk.red : page.tokenCount > 15000 ? chalk.yellow : chalk.green;
      const snrColor = page.signalToNoiseRatio >= 0.7 ? chalk.green : page.signalToNoiseRatio >= 0.5 ? chalk.yellow : chalk.red;
      const url = truncateUrl(page.url, 45);
      console.log(`    ${tokenColor(tokens.padStart(7))}  ${snrColor(snr.padStart(4))}  ${chalk.dim(url)}`);
    }

    console.log("");
  }

  // Priority fixes with remediation
  const fails = categories.flatMap((c) =>
    c.findings.filter((f) => f.severity === "fail"),
  );
  const warns = categories.flatMap((c) =>
    c.findings.filter((f) => f.severity === "warn"),
  );

  if (fails.length > 0 || warns.length > 0) {
    console.log(chalk.bold("  Priority Fixes"));
    console.log(chalk.dim("  " + "-".repeat(70)));

    let fixNum = 1;
    for (const finding of [...fails.slice(0, 5), ...warns.slice(0, 3)]) {
      const severity = finding.severity === "fail" ? chalk.red("FAIL") : chalk.yellow("WARN");
      console.log(`    ${chalk.bold(String(fixNum) + ".")} ${severity}  ${finding.message}`);

      if (finding.fix) {
        const fixLines = finding.fix.split("\n");
        for (const line of fixLines) {
          console.log(`       ${chalk.cyan(line)}`);
        }
      }
      fixNum++;
    }

    console.log("");
  }

  // Generated fixes summary
  if (report.generatedFixes && report.generatedFixes.length > 0) {
    console.log(chalk.bold.green("  Generated Fix Files"));
    console.log(chalk.dim("  " + "-".repeat(70)));

    for (const fix of report.generatedFixes) {
      console.log(`    ${chalk.green("+")} ${chalk.bold(fix.filename)}`);
      console.log(`      ${chalk.dim(fix.description)}`);
    }

    console.log("");
    console.log(chalk.dim("  Fix files are saved in the current directory."));
    console.log("");
  }

  // Footer
  console.log(
    chalk.dim(
      `  Generated by AEO Auditor v${report.version} at ${report.timestamp}`,
    ),
  );
  console.log("");
}

function renderBar(score: number, width: number): string {
  const filled = Math.round((score / 100) * width);
  const empty = width - filled;
  const color = getScoreColor(score);
  return color("\u2588".repeat(filled)) + chalk.dim("\u2591".repeat(empty));
}

function getScoreColor(score: number): (s: string) => string {
  if (score >= 80) return chalk.green;
  if (score >= 60) return chalk.yellow;
  if (score >= 40) return chalk.hex("#FF8C00");
  return chalk.red;
}

function getGradeColor(grade: string): (s: string) => string {
  if (grade === "A+" || grade === "A") return chalk.green;
  if (grade === "B") return chalk.yellow;
  if (grade === "C") return chalk.hex("#FF8C00");
  return chalk.red;
}

function getSeverityIcon(severity: Finding["severity"]): string {
  switch (severity) {
    case "pass": return chalk.green("\u2713");
    case "info": return chalk.cyan("i");
    case "warn": return chalk.yellow("!");
    case "fail": return chalk.red("\u2717");
  }
}

function getSeverityColor(severity: Finding["severity"]): (s: string) => string {
  switch (severity) {
    case "pass": return chalk.green;
    case "info": return chalk.dim;
    case "warn": return chalk.yellow;
    case "fail": return chalk.red;
  }
}

function sortFindings(findings: Finding[]): Finding[] {
  const order = { fail: 0, warn: 1, pass: 2, info: 3 };
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
}

function truncateUrl(url: string, maxLen: number): string {
  if (url.length <= maxLen) return url;
  const parsed = new URL(url);
  const path = parsed.pathname;
  if (path.length > maxLen - 3) {
    return "..." + path.slice(-(maxLen - 3));
  }
  return url.slice(0, maxLen - 3) + "...";
}

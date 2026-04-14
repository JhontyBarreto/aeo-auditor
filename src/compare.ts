/**
 * Competitive benchmarking.
 * Audit two sites and produce a side-by-side comparison.
 */

import chalk from "chalk";
import type { AuditConfig, AuditReport, ComparisonReport, CategoryComparison, CategoryName } from "./types.js";
import { audit } from "./index.js";
import { CATEGORY_LABELS } from "./config.js";
import { log } from "./utils/logger.js";

/** Run audits on two sites and produce a comparison */
export async function compareSites(
  urlA: string,
  urlB: string,
  options: Partial<Omit<AuditConfig, "url">> = {},
): Promise<ComparisonReport> {
  log(`\n  Auditing both sites for comparison...`);

  // Run both audits (sequentially to avoid overwhelming target servers)
  log(`\n  Site A: ${urlA}`);
  const reportA = await audit(urlA, options);

  log(`\n  Site B: ${urlB}`);
  const reportB = await audit(urlB, options);

  // Build category comparisons
  const categoryComparisons: CategoryComparison[] = [];

  for (const catA of reportA.categories) {
    const catB = reportB.categories.find((c) => c.category === catA.category);
    const scoreA = catA.maxScore > 0 ? Math.round((catA.score / catA.maxScore) * 100) : 0;
    const scoreB = catB && catB.maxScore > 0 ? Math.round((catB.score / catB.maxScore) * 100) : 0;

    categoryComparisons.push({
      category: catA.category,
      label: CATEGORY_LABELS[catA.category] || catA.label,
      scoreA,
      scoreB,
      winner: scoreA > scoreB ? "A" : scoreB > scoreA ? "B" : "tie",
    });
  }

  const scoreDiff = reportA.overallScore - reportB.overallScore;

  return {
    siteA: reportA,
    siteB: reportB,
    timestamp: new Date().toISOString(),
    version: reportA.version,
    summary: {
      winner: scoreDiff > 0 ? urlA : scoreDiff < 0 ? urlB : "tie",
      scoreDiff: Math.abs(scoreDiff),
      categoryComparisons,
    },
  };
}

/** Print comparison report to console */
export function reportComparison(report: ComparisonReport): void {
  const { siteA, siteB, summary } = report;

  console.log("");
  console.log(chalk.bold("  AEO Competitive Benchmark"));
  console.log(chalk.dim("  " + "=".repeat(70)));
  console.log("");

  // Overall scores
  const colorA = getScoreColor(siteA.overallScore);
  const colorB = getScoreColor(siteB.overallScore);

  const labelA = truncateUrl(siteA.target, 30);
  const labelB = truncateUrl(siteB.target, 30);

  console.log(
    `  ${chalk.bold("Site A:")} ${labelA}`,
  );
  console.log(
    `  ${chalk.bold("Site B:")} ${labelB}`,
  );
  console.log("");

  // Score comparison header
  console.log(
    `  ${"".padEnd(24)} ${chalk.bold("Site A".padStart(10))} ${chalk.bold("Site B".padStart(10))}  ${"Winner"}`,
  );
  console.log(chalk.dim("  " + "-".repeat(70)));

  // Overall
  const overallWinner = siteA.overallScore > siteB.overallScore ? "A" : siteB.overallScore > siteA.overallScore ? "B" : "-";
  console.log(
    `  ${chalk.bold("Overall Score".padEnd(24))} ${colorA(String(siteA.overallScore).padStart(8))}% ${colorB(String(siteB.overallScore).padStart(8))}%  ${winnerBadge(overallWinner)}`,
  );
  console.log(
    `  ${"Grade".padEnd(24)} ${colorA(siteA.grade.padStart(9))} ${colorB(siteB.grade.padStart(9))}`,
  );
  console.log("");

  // Category breakdown
  console.log(chalk.bold("  Category Breakdown"));
  console.log(chalk.dim("  " + "-".repeat(70)));

  for (const cat of summary.categoryComparisons) {
    const cA = getScoreColor(cat.scoreA);
    const cB = getScoreColor(cat.scoreB);
    const diff = cat.scoreA - cat.scoreB;
    const diffStr = diff > 0 ? chalk.green(`+${diff}`) : diff < 0 ? chalk.red(`${diff}`) : chalk.dim("0");

    console.log(
      `  ${cat.label.padEnd(24)} ${cA(String(cat.scoreA).padStart(8))}% ${cB(String(cat.scoreB).padStart(8))}%  ${winnerBadge(cat.winner)} ${diffStr}`,
    );
  }

  console.log("");

  // Advantages per site
  const aWins = summary.categoryComparisons.filter((c) => c.winner === "A");
  const bWins = summary.categoryComparisons.filter((c) => c.winner === "B");

  if (aWins.length > 0) {
    console.log(chalk.bold(`  ${labelA} wins at:`));
    for (const cat of aWins) {
      console.log(chalk.green(`    + ${cat.label} (${cat.scoreA}% vs ${cat.scoreB}%)`));
    }
    console.log("");
  }

  if (bWins.length > 0) {
    console.log(chalk.bold(`  ${labelB} wins at:`));
    for (const cat of bWins) {
      console.log(chalk.green(`    + ${cat.label} (${cat.scoreB}% vs ${cat.scoreA}%)`));
    }
    console.log("");
  }

  // Stats comparison
  console.log(chalk.bold("  Page Stats"));
  console.log(chalk.dim("  " + "-".repeat(70)));

  const avgTokensA = siteA.pageResults.length > 0
    ? Math.round(siteA.pageResults.reduce((s, p) => s + p.tokenCount, 0) / siteA.pageResults.length)
    : 0;
  const avgTokensB = siteB.pageResults.length > 0
    ? Math.round(siteB.pageResults.reduce((s, p) => s + p.tokenCount, 0) / siteB.pageResults.length)
    : 0;

  const avgSnrA = siteA.pageResults.length > 0
    ? Math.round(siteA.pageResults.reduce((s, p) => s + p.signalToNoiseRatio, 0) / siteA.pageResults.length * 100)
    : 0;
  const avgSnrB = siteB.pageResults.length > 0
    ? Math.round(siteB.pageResults.reduce((s, p) => s + p.signalToNoiseRatio, 0) / siteB.pageResults.length * 100)
    : 0;

  console.log(`  ${"Pages Audited".padEnd(24)} ${String(siteA.pagesAudited).padStart(9)} ${String(siteB.pagesAudited).padStart(9)}`);
  console.log(`  ${"Avg Tokens/Page".padEnd(24)} ${String(avgTokensA).padStart(9)} ${String(avgTokensB).padStart(9)}`);
  console.log(`  ${"Avg Signal:Noise".padEnd(24)} ${(avgSnrA + "%").padStart(9)} ${(avgSnrB + "%").padStart(9)}`);
  console.log("");

  // Final verdict
  if (summary.winner !== "tie") {
    console.log(
      chalk.bold.green(`  Winner: ${summary.winner} (by ${summary.scoreDiff} points)`),
    );
  } else {
    console.log(chalk.bold.yellow(`  Result: Tie (both scored ${siteA.overallScore})`));
  }

  console.log("");
  console.log(chalk.dim(`  Generated by AEO Auditor v${report.version}`));
  console.log("");
}

function getScoreColor(score: number): (s: string) => string {
  if (score >= 80) return chalk.green;
  if (score >= 60) return chalk.yellow;
  if (score >= 40) return chalk.hex("#FF8C00");
  return chalk.red;
}

function winnerBadge(winner: "A" | "B" | "tie" | string): string {
  if (winner === "A") return chalk.cyan("< A");
  if (winner === "B") return chalk.magenta("B >");
  return chalk.dim(" = ");
}

function truncateUrl(url: string, maxLen: number): string {
  if (url.length <= maxLen) return url;
  return url.slice(0, maxLen - 3) + "...";
}

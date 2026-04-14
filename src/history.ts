/**
 * Historical tracking.
 * Store and retrieve audit history for trend tracking.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import chalk from "chalk";
import type { AuditReport, HistoryEntry } from "./types.js";
import { log } from "./utils/logger.js";

const DEFAULT_HISTORY_PATH = ".aeo-history.json";
const MAX_HISTORY_ENTRIES = 100;

interface HistoryFile {
  target: string;
  entries: HistoryEntry[];
}

/** Save current audit to history */
export async function saveToHistory(
  report: AuditReport,
  historyPath: string = DEFAULT_HISTORY_PATH,
): Promise<void> {
  let history: HistoryFile;

  try {
    const raw = await readFile(historyPath, "utf-8");
    history = JSON.parse(raw);
  } catch {
    history = { target: report.target, entries: [] };
  }

  const categoryScores: Record<string, number> = {};
  for (const cat of report.categories) {
    categoryScores[cat.category] =
      cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
  }

  history.entries.push({
    timestamp: report.timestamp,
    overallScore: report.overallScore,
    grade: report.grade,
    categoryScores,
  });

  // Keep last N entries
  if (history.entries.length > MAX_HISTORY_ENTRIES) {
    history.entries = history.entries.slice(-MAX_HISTORY_ENTRIES);
  }

  await mkdir(dirname(historyPath) || ".", { recursive: true }).catch(() => {});
  await writeFile(historyPath, JSON.stringify(history, null, 2), "utf-8");
}

/** Load history for a site */
export async function loadHistory(
  historyPath: string = DEFAULT_HISTORY_PATH,
): Promise<HistoryEntry[]> {
  try {
    const raw = await readFile(historyPath, "utf-8");
    const history: HistoryFile = JSON.parse(raw);
    return history.entries;
  } catch {
    return [];
  }
}

/** Print history trend to console */
export function reportHistory(
  current: AuditReport,
  history: HistoryEntry[],
): void {
  if (history.length === 0) return;

  const previous = history[history.length - 1];
  const scoreDiff = current.overallScore - previous.overallScore;

  console.log("");
  console.log(chalk.bold("  Trend (vs. Previous Audit)"));
  console.log(chalk.dim("  " + "-".repeat(60)));

  // Overall score change
  const arrow = scoreDiff > 0 ? chalk.green("^") : scoreDiff < 0 ? chalk.red("v") : chalk.dim("=");
  const diffStr = scoreDiff > 0 ? chalk.green(`+${scoreDiff}`) : scoreDiff < 0 ? chalk.red(`${scoreDiff}`) : chalk.dim("0");

  console.log(
    `  Overall: ${previous.overallScore} (${previous.grade}) ${arrow} ${current.overallScore} (${current.grade})  ${diffStr} points`,
  );

  // Category changes
  for (const cat of current.categories) {
    const prevScore = previous.categoryScores[cat.category];
    if (prevScore === undefined) continue;

    const currentScore = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
    const catDiff = currentScore - prevScore;

    if (catDiff === 0) continue;

    const catArrow = catDiff > 0 ? chalk.green(`+${catDiff}`) : chalk.red(`${catDiff}`);
    console.log(`  ${cat.label.padEnd(24)} ${prevScore}% -> ${currentScore}%  ${catArrow}`);
  }

  // Show how many audits in history
  console.log(chalk.dim(`\n  ${history.length} previous audit(s) in history`));

  // Show longest streak info
  if (history.length >= 3) {
    const scores = [...history.map((h) => h.overallScore), current.overallScore];
    let improving = 0;
    for (let i = scores.length - 1; i > 0; i--) {
      if (scores[i] > scores[i - 1]) improving++;
      else break;
    }
    if (improving >= 2) {
      console.log(chalk.green(`  ${improving}-audit improvement streak!`));
    }
  }

  console.log("");
}

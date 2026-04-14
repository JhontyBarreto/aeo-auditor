/**
 * Scoring engine.
 * Aggregates per-category scores into an overall grade.
 */

import type { CategoryResult, AuditReport, PageResult } from "../types.js";
import { DEFAULT_WEIGHTS } from "../config.js";

export function calculateOverallScore(categories: CategoryResult[]): {
  score: number;
  grade: string;
} {
  let totalWeight = 0;
  let weightedSum = 0;

  for (const cat of categories) {
    const weight =
      DEFAULT_WEIGHTS.find((w) => w.category === cat.category)?.weight ?? 10;
    const normalizedScore =
      cat.maxScore > 0 ? (cat.score / cat.maxScore) * 100 : 0;

    weightedSum += normalizedScore * weight;
    totalWeight += weight;
  }

  const score = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  const grade = scoreToGrade(score);

  return { score, grade };
}

function scoreToGrade(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "F";
}

export function buildReport(
  target: string,
  categories: CategoryResult[],
  pages: Map<string, PageResult>,
  startTime: number,
  version: string,
): AuditReport {
  const { score, grade } = calculateOverallScore(categories);

  return {
    target,
    timestamp: new Date().toISOString(),
    version,
    duration: Date.now() - startTime,
    pagesAudited: pages.size,
    categories,
    overallScore: score,
    grade,
    pageResults: Array.from(pages.values()),
  };
}

/**
 * Token estimation utilities.
 *
 * Uses a simple approximation: characters / 4.
 * This is within ~10% of actual cl100k_base tokenization for English text,
 * which is accurate enough for threshold checks.
 */

/** Estimate token count from a string */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // cl100k_base averages roughly 1 token per 4 characters for English
  return Math.ceil(text.length / 4);
}

/** Format token count for display */
export function formatTokenCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return count.toString();
}

/** Check if a token count exceeds a threshold */
export function exceedsThreshold(
  tokenCount: number,
  threshold: number,
): boolean {
  return tokenCount > threshold;
}

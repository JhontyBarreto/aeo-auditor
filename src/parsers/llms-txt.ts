/**
 * llms.txt parser.
 * Parses the llms.txt format: a Markdown-formatted directory of documentation.
 */

import type { LlmsTxtFile, LlmsTxtEntry } from "../types.js";
import { estimateTokens } from "../utils/tokens.js";

export function parseLlmsTxt(content: string): LlmsTxtFile {
  const entries: LlmsTxtEntry[] = [];
  let title: string | undefined;
  let description: string | undefined;

  const lines = content.split("\n");
  let foundFirstHeading = false;
  const descriptionLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Extract top-level title (first H1)
    if (!foundFirstHeading && line.startsWith("# ")) {
      title = line.slice(2).trim();
      foundFirstHeading = true;
      continue;
    }

    // Lines before any link entries after the title are description
    if (foundFirstHeading && entries.length === 0 && !line.startsWith("-") && !line.startsWith("##")) {
      if (line) {
        descriptionLines.push(line);
      }
      continue;
    }

    // Parse Markdown links: - [Title](url): description
    // or - [Title](url) - description
    const linkMatch = line.match(
      /^[-*]\s*\[([^\]]+)\]\(([^)]+)\)(?:\s*[:|-]\s*(.+))?$/,
    );
    if (linkMatch) {
      entries.push({
        title: linkMatch[1].trim(),
        url: linkMatch[2].trim(),
        description: linkMatch[3]?.trim(),
      });
    }
  }

  if (descriptionLines.length > 0) {
    description = descriptionLines.join(" ").trim();
  }

  return {
    title,
    description,
    entries,
    rawContent: content,
    tokenCount: estimateTokens(content),
  };
}

/** Validate the quality of a llms.txt file */
export function validateLlmsTxt(
  file: LlmsTxtFile,
): { score: number; issues: string[] } {
  const issues: string[] = [];
  let score = 100;

  if (!file.title) {
    issues.push("Missing title (H1 heading)");
    score -= 15;
  }

  if (file.entries.length === 0) {
    issues.push("No linked entries found");
    score -= 40;
  }

  // Check for descriptions
  const entriesWithDesc = file.entries.filter((e) => e.description);
  if (entriesWithDesc.length < file.entries.length * 0.5) {
    issues.push(
      `Only ${entriesWithDesc.length}/${file.entries.length} entries have descriptions. Descriptions help agents decide which pages to fetch.`,
    );
    score -= 20;
  }

  // Check token count
  if (file.tokenCount > 5000) {
    issues.push(
      `llms.txt is ${file.tokenCount} tokens. Ideally under 5,000 tokens so it doesn't consume too much of an agent's context window.`,
    );
    score -= 15;
  }

  // Check for broken-looking URLs
  const relativeUrls = file.entries.filter(
    (e) => !e.url.startsWith("http") && !e.url.startsWith("/"),
  );
  if (relativeUrls.length > 0) {
    issues.push(
      `${relativeUrls.length} entries have relative URLs without leading slash. Use absolute URLs or paths starting with /.`,
    );
    score -= 10;
  }

  return { score: Math.max(0, score), issues };
}

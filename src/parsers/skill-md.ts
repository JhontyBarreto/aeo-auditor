/**
 * skill.md parser.
 * Parses capability signaling files that tell agents what an API/service can do.
 */

import type { SkillMdFile } from "../types.js";

export function parseSkillMd(content: string): SkillMdFile {
  const result: SkillMdFile = {
    capabilities: [],
    inputs: [],
    constraints: [],
    docLinks: [],
    rawContent: content,
  };

  // Parse YAML frontmatter
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const fm = frontmatterMatch[1];
    const nameMatch = fm.match(/^name:\s*(.+)$/m);
    const descMatch = fm.match(/^description:\s*(.+)$/m);
    if (nameMatch) result.name = nameMatch[1].trim();
    if (descMatch) result.description = descMatch[1].trim();
  }

  // Parse sections
  const sections = splitBySections(content);

  for (const [heading, body] of sections) {
    const lowerHeading = heading.toLowerCase();
    const items = extractListItems(body);

    if (
      lowerHeading.includes("can accomplish") ||
      lowerHeading.includes("capabilities") ||
      lowerHeading.includes("what i can") ||
      lowerHeading.includes("features")
    ) {
      result.capabilities.push(...items);
    } else if (
      lowerHeading.includes("input") ||
      lowerHeading.includes("required") ||
      lowerHeading.includes("prerequisite")
    ) {
      result.inputs.push(...items);
    } else if (
      lowerHeading.includes("constraint") ||
      lowerHeading.includes("limit") ||
      lowerHeading.includes("restriction")
    ) {
      result.constraints.push(...items);
    } else if (
      lowerHeading.includes("documentation") ||
      lowerHeading.includes("reference") ||
      lowerHeading.includes("links") ||
      lowerHeading.includes("resources")
    ) {
      // Extract links from this section
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      let match;
      while ((match = linkRegex.exec(body)) !== null) {
        result.docLinks.push(match[2]);
      }
    }
  }

  return result;
}

/** Split Markdown content into sections by headings */
function splitBySections(content: string): Array<[string, string]> {
  const sections: Array<[string, string]> = [];
  const lines = content.split("\n");
  let currentHeading = "";
  let currentBody: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      if (currentHeading) {
        sections.push([currentHeading, currentBody.join("\n")]);
      }
      currentHeading = headingMatch[1];
      currentBody = [];
    } else {
      currentBody.push(line);
    }
  }

  if (currentHeading) {
    sections.push([currentHeading, currentBody.join("\n")]);
  }

  return sections;
}

/** Extract bullet list items from Markdown text */
function extractListItems(text: string): string[] {
  const items: string[] = [];
  const lines = text.split("\n");

  for (const line of lines) {
    const match = line.match(/^[-*]\s+(.+)$/);
    if (match) {
      items.push(match[1].trim());
    }
  }

  return items;
}

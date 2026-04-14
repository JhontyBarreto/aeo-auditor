/**
 * robots.txt parser.
 * Extracts user-agent directives with allow/disallow rules.
 */

import type { RobotsDirective } from "../types.js";

export function parseRobotsTxt(content: string): RobotsDirective[] {
  const directives: RobotsDirective[] = [];
  let current: RobotsDirective | null = null;

  const lines = content.split("\n");

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Skip empty lines and comments
    if (!line || line.startsWith("#")) {
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    switch (field) {
      case "user-agent":
        // Start a new directive block
        current = {
          userAgent: value,
          disallowPaths: [],
          allowPaths: [],
        };
        directives.push(current);
        break;

      case "disallow":
        if (current && value) {
          current.disallowPaths.push(value);
        }
        break;

      case "allow":
        if (current && value) {
          current.allowPaths.push(value);
        }
        break;

      case "crawl-delay":
        if (current) {
          const delay = parseFloat(value);
          if (!isNaN(delay)) {
            current.crawlDelay = delay;
          }
        }
        break;
    }
  }

  return directives;
}

/**
 * Check if a specific AI agent is blocked by robots.txt directives.
 * Returns true if the agent is blocked from crawling the root path.
 */
export function isAgentBlocked(
  directives: RobotsDirective[],
  agentName: string,
): boolean {
  // First check for agent-specific rules
  const agentDirective = directives.find(
    (d) => d.userAgent.toLowerCase() === agentName.toLowerCase(),
  );

  if (agentDirective) {
    // If there's a specific "Disallow: /" and no "Allow: /", it's blocked
    if (
      agentDirective.disallowPaths.includes("/") &&
      !agentDirective.allowPaths.includes("/")
    ) {
      return true;
    }
    // If there's a specific directive but no blanket disallow, it's allowed
    return false;
  }

  // Fall back to wildcard rules
  const wildcardDirective = directives.find((d) => d.userAgent === "*");
  if (wildcardDirective) {
    return (
      wildcardDirective.disallowPaths.includes("/") &&
      !wildcardDirective.allowPaths.includes("/")
    );
  }

  // No rules found means allowed
  return false;
}

/** Get all blocked AI agents from a set of known agent names */
export function getBlockedAgents(
  directives: RobotsDirective[],
  knownAgents: string[],
): string[] {
  return knownAgents.filter((agent) => isAgentBlocked(directives, agent));
}

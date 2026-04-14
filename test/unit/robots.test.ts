import { describe, it, expect } from "vitest";
import { parseRobotsTxt, isAgentBlocked, getBlockedAgents } from "../../src/parsers/robots.js";

describe("parseRobotsTxt", () => {
  it("parses basic user-agent with disallow", () => {
    const directives = parseRobotsTxt(`
User-agent: GPTBot
Disallow: /
    `);
    expect(directives).toHaveLength(1);
    expect(directives[0].userAgent).toBe("GPTBot");
    expect(directives[0].disallowPaths).toEqual(["/"]);
  });

  it("parses multiple user-agent blocks", () => {
    const directives = parseRobotsTxt(`
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /private
Allow: /docs

User-agent: *
Allow: /
    `);
    expect(directives).toHaveLength(3);
    expect(directives[1].userAgent).toBe("ClaudeBot");
    expect(directives[1].disallowPaths).toEqual(["/private"]);
    expect(directives[1].allowPaths).toEqual(["/docs"]);
  });

  it("parses crawl-delay", () => {
    const directives = parseRobotsTxt(`
User-agent: *
Crawl-delay: 10
Disallow: /admin
    `);
    expect(directives[0].crawlDelay).toBe(10);
  });

  it("ignores comments and empty lines", () => {
    const directives = parseRobotsTxt(`
# This is a comment
User-agent: Googlebot

# Another comment
Disallow: /private
    `);
    expect(directives).toHaveLength(1);
    expect(directives[0].disallowPaths).toEqual(["/private"]);
  });

  it("returns empty array for empty input", () => {
    expect(parseRobotsTxt("")).toEqual([]);
    expect(parseRobotsTxt("# just comments")).toEqual([]);
  });
});

describe("isAgentBlocked", () => {
  const directives = parseRobotsTxt(`
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Allow: /

User-agent: *
Disallow: /private
  `);

  it("detects blocked agent", () => {
    expect(isAgentBlocked(directives, "GPTBot")).toBe(true);
  });

  it("detects allowed agent", () => {
    expect(isAgentBlocked(directives, "ClaudeBot")).toBe(false);
  });

  it("falls back to wildcard for unknown agents", () => {
    expect(isAgentBlocked(directives, "UnknownBot")).toBe(false);
  });

  it("handles wildcard disallow all", () => {
    const strict = parseRobotsTxt(`
User-agent: *
Disallow: /
    `);
    expect(isAgentBlocked(strict, "AnyBot")).toBe(true);
  });

  it("returns false when no rules exist", () => {
    expect(isAgentBlocked([], "SomeBot")).toBe(false);
  });
});

describe("getBlockedAgents", () => {
  it("returns list of blocked agents", () => {
    const directives = parseRobotsTxt(`
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Googlebot
Allow: /
    `);

    const blocked = getBlockedAgents(directives, ["GPTBot", "ClaudeBot", "Googlebot", "Bingbot"]);
    expect(blocked).toEqual(["GPTBot", "ClaudeBot"]);
  });
});

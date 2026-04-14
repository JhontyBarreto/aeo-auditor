import { describe, it, expect } from "vitest";
import { parseLlmsTxt, validateLlmsTxt } from "../../src/parsers/llms-txt.js";

describe("parseLlmsTxt", () => {
  it("parses a well-formed llms.txt", () => {
    const result = parseLlmsTxt(`# My Product Docs

Some description here.

## Getting Started
- [Quick Start](/docs/quickstart): Install and make your first API call
- [Authentication](/docs/auth): OAuth 2.0 and API key patterns

## API Reference
- [Users API](/docs/api/users): CRUD operations for users
    `);

    expect(result.title).toBe("My Product Docs");
    expect(result.description).toBe("Some description here.");
    expect(result.entries).toHaveLength(3);
    expect(result.entries[0].title).toBe("Quick Start");
    expect(result.entries[0].url).toBe("/docs/quickstart");
    expect(result.entries[0].description).toBe("Install and make your first API call");
  });

  it("handles entries without descriptions", () => {
    const result = parseLlmsTxt(`# Docs
- [Page A](/a)
- [Page B](/b): Has description
    `);

    expect(result.entries).toHaveLength(2);
    expect(result.entries[0].description).toBeUndefined();
    expect(result.entries[1].description).toBe("Has description");
  });

  it("handles entries with dash separator", () => {
    const result = parseLlmsTxt(`# Docs
- [Page](/url) - Description with dash
    `);
    expect(result.entries[0].description).toBe("Description with dash");
  });

  it("calculates token count", () => {
    const result = parseLlmsTxt("# Title\n- [Link](/url): Desc");
    expect(result.tokenCount).toBeGreaterThan(0);
  });

  it("handles empty content", () => {
    const result = parseLlmsTxt("");
    expect(result.entries).toHaveLength(0);
    expect(result.title).toBeUndefined();
  });
});

describe("validateLlmsTxt", () => {
  it("gives high score for well-formed file", () => {
    const file = parseLlmsTxt(`# Product Docs
- [Page 1](/a): Description one
- [Page 2](/b): Description two
- [Page 3](/c): Description three
    `);

    const { score, issues } = validateLlmsTxt(file);
    expect(score).toBeGreaterThanOrEqual(70);
  });

  it("penalizes missing title", () => {
    const file = parseLlmsTxt(`- [Page](/a): Description`);
    const { issues } = validateLlmsTxt(file);
    expect(issues).toContain("Missing title (H1 heading)");
  });

  it("penalizes no entries", () => {
    const file = parseLlmsTxt(`# Title\nJust some text.`);
    const { score, issues } = validateLlmsTxt(file);
    expect(issues).toContain("No linked entries found");
    expect(score).toBeLessThanOrEqual(60);
  });

  it("penalizes entries without descriptions", () => {
    const file = parseLlmsTxt(`# Title
- [A](/a)
- [B](/b)
- [C](/c)
- [D](/d)
    `);
    const { issues } = validateLlmsTxt(file);
    expect(issues.some((i) => i.includes("descriptions"))).toBe(true);
  });
});

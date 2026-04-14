import { describe, it, expect } from "vitest";
import { parseSkillMd } from "../../src/parsers/skill-md.js";

describe("parseSkillMd", () => {
  it("parses frontmatter", () => {
    const result = parseSkillMd(`---
name: auth-service
description: Handles user authentication
---

## What I can accomplish
- Authenticate users via OAuth 2.0
- Issue JWT tokens
    `);

    expect(result.name).toBe("auth-service");
    expect(result.description).toBe("Handles user authentication");
    expect(result.capabilities).toHaveLength(2);
    expect(result.capabilities[0]).toBe("Authenticate users via OAuth 2.0");
  });

  it("parses constraints section", () => {
    const result = parseSkillMd(`## Constraints
- Rate limit: 1000 requests per minute
- Token expiry: 1 hour
    `);

    expect(result.constraints).toHaveLength(2);
    expect(result.constraints[0]).toContain("Rate limit");
  });

  it("parses required inputs", () => {
    const result = parseSkillMd(`## Required inputs
- Client ID
- Client Secret
- Redirect URI
    `);

    expect(result.inputs).toHaveLength(3);
  });

  it("extracts documentation links", () => {
    const result = parseSkillMd(`## Key documentation
- [OAuth Guide](/docs/oauth): Full flow walkthrough
- [Token Reference](/docs/tokens): Token structure
    `);

    expect(result.docLinks).toHaveLength(2);
    expect(result.docLinks[0]).toBe("/docs/oauth");
  });

  it("handles file without frontmatter", () => {
    const result = parseSkillMd(`## Features
- Feature one
- Feature two
    `);

    expect(result.name).toBeUndefined();
    expect(result.capabilities.length).toBeGreaterThanOrEqual(0);
  });

  it("handles empty content", () => {
    const result = parseSkillMd("");
    expect(result.capabilities).toHaveLength(0);
    expect(result.inputs).toHaveLength(0);
  });
});

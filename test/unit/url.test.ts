import { describe, it, expect } from "vitest";
import { normalizeUrl, isSameOrigin, isContentUrl, resolveUrl } from "../../src/utils/url.js";

describe("normalizeUrl", () => {
  it("removes trailing slash", () => {
    expect(normalizeUrl("https://example.com/docs/")).toBe("https://example.com/docs");
  });

  it("keeps root slash", () => {
    expect(normalizeUrl("https://example.com/")).toBe("https://example.com/");
  });

  it("removes fragments", () => {
    expect(normalizeUrl("https://example.com/page#section")).toBe("https://example.com/page");
  });

  it("sorts query params", () => {
    const result = normalizeUrl("https://example.com/page?b=2&a=1");
    expect(result).toBe("https://example.com/page?a=1&b=2");
  });

  it("returns raw string for invalid URL", () => {
    expect(normalizeUrl("not-a-url")).toBe("not-a-url");
  });
});

describe("isSameOrigin", () => {
  it("matches same origin", () => {
    expect(isSameOrigin("https://example.com/a", "https://example.com/b")).toBe(true);
  });

  it("rejects different origins", () => {
    expect(isSameOrigin("https://example.com/a", "https://other.com/a")).toBe(false);
  });

  it("rejects different protocols", () => {
    expect(isSameOrigin("http://example.com", "https://example.com")).toBe(false);
  });
});

describe("isContentUrl", () => {
  it("accepts HTML pages", () => {
    expect(isContentUrl("https://example.com/docs/page")).toBe(true);
    expect(isContentUrl("https://example.com/")).toBe(true);
  });

  it("rejects image files", () => {
    expect(isContentUrl("https://example.com/logo.png")).toBe(false);
    expect(isContentUrl("https://example.com/photo.jpg")).toBe(false);
  });

  it("rejects CSS/JS files", () => {
    expect(isContentUrl("https://example.com/style.css")).toBe(false);
    expect(isContentUrl("https://example.com/app.js")).toBe(false);
  });

  it("rejects font files", () => {
    expect(isContentUrl("https://example.com/font.woff2")).toBe(false);
  });
});

describe("resolveUrl", () => {
  it("resolves relative path", () => {
    expect(resolveUrl("https://example.com/docs/", "page")).toBe("https://example.com/docs/page");
  });

  it("resolves absolute path", () => {
    expect(resolveUrl("https://example.com/docs/", "/other")).toBe("https://example.com/other");
  });

  it("returns input for invalid relative", () => {
    expect(resolveUrl("not-a-url", "also-not")).toBe("also-not");
  });
});

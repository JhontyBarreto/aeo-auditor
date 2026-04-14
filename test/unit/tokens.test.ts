import { describe, it, expect } from "vitest";
import { estimateTokens, formatTokenCount, exceedsThreshold } from "../../src/utils/tokens.js";

describe("estimateTokens", () => {
  it("returns 0 for empty string", () => {
    expect(estimateTokens("")).toBe(0);
  });

  it("estimates roughly 1 token per 4 characters", () => {
    const text = "a".repeat(400);
    expect(estimateTokens(text)).toBe(100);
  });

  it("rounds up", () => {
    expect(estimateTokens("hello")).toBe(2); // 5/4 = 1.25, ceil = 2
  });

  it("handles typical English text", () => {
    const text = "The quick brown fox jumps over the lazy dog. This is a typical English sentence with common words.";
    const tokens = estimateTokens(text);
    // ~96 chars / 4 = 24 tokens
    expect(tokens).toBeGreaterThan(20);
    expect(tokens).toBeLessThan(30);
  });
});

describe("formatTokenCount", () => {
  it("formats numbers under 1000", () => {
    expect(formatTokenCount(500)).toBe("500");
  });

  it("formats thousands with K suffix", () => {
    expect(formatTokenCount(1500)).toBe("1.5K");
    expect(formatTokenCount(30000)).toBe("30.0K");
  });
});

describe("exceedsThreshold", () => {
  it("returns true when over threshold", () => {
    expect(exceedsThreshold(31000, 30000)).toBe(true);
  });

  it("returns false when under threshold", () => {
    expect(exceedsThreshold(29000, 30000)).toBe(false);
  });

  it("returns false when equal", () => {
    expect(exceedsThreshold(30000, 30000)).toBe(false);
  });
});

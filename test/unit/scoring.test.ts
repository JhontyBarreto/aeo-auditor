import { describe, it, expect } from "vitest";
import { calculateOverallScore } from "../../src/scoring/index.js";
import type { CategoryResult } from "../../src/types.js";

function makeCategory(
  category: CategoryResult["category"],
  score: number,
  maxScore: number = 100,
): CategoryResult {
  return {
    category,
    label: category,
    score,
    maxScore,
    findings: [],
  };
}

describe("calculateOverallScore", () => {
  it("calculates weighted average", () => {
    const categories: CategoryResult[] = [
      makeCategory("discovery", 100, 100),
      makeCategory("content-structure", 100, 100),
      makeCategory("token-economics", 100, 100),
      makeCategory("capability-signaling", 100, 100),
      makeCategory("analytics-readiness", 100, 100),
      makeCategory("ux-bridge", 100, 100),
    ];

    const { score, grade } = calculateOverallScore(categories);
    expect(score).toBe(100);
    expect(grade).toBe("A+");
  });

  it("returns F for all zeros", () => {
    const categories: CategoryResult[] = [
      makeCategory("discovery", 0, 100),
      makeCategory("content-structure", 0, 100),
      makeCategory("token-economics", 0, 100),
      makeCategory("capability-signaling", 0, 100),
      makeCategory("analytics-readiness", 0, 100),
      makeCategory("ux-bridge", 0, 100),
    ];

    const { score, grade } = calculateOverallScore(categories);
    expect(score).toBe(0);
    expect(grade).toBe("F");
  });

  it("weighs discovery higher than ux-bridge", () => {
    // Only discovery passes (weight 25)
    const discoveryOnly: CategoryResult[] = [
      makeCategory("discovery", 100, 100),
      makeCategory("content-structure", 0, 100),
      makeCategory("token-economics", 0, 100),
      makeCategory("capability-signaling", 0, 100),
      makeCategory("analytics-readiness", 0, 100),
      makeCategory("ux-bridge", 0, 100),
    ];

    // Only ux-bridge passes (weight 10)
    const uxOnly: CategoryResult[] = [
      makeCategory("discovery", 0, 100),
      makeCategory("content-structure", 0, 100),
      makeCategory("token-economics", 0, 100),
      makeCategory("capability-signaling", 0, 100),
      makeCategory("analytics-readiness", 0, 100),
      makeCategory("ux-bridge", 100, 100),
    ];

    const discoveryScore = calculateOverallScore(discoveryOnly).score;
    const uxScore = calculateOverallScore(uxOnly).score;

    expect(discoveryScore).toBeGreaterThan(uxScore);
  });

  it("returns correct grade boundaries", () => {
    const grades = [
      { score: 95, expected: "A+" },
      { score: 85, expected: "A" },
      { score: 75, expected: "B" },
      { score: 65, expected: "C" },
      { score: 55, expected: "D" },
      { score: 45, expected: "F" },
    ];

    for (const { score, expected } of grades) {
      const categories: CategoryResult[] = [
        makeCategory("discovery", score, 100),
        makeCategory("content-structure", score, 100),
        makeCategory("token-economics", score, 100),
        makeCategory("capability-signaling", score, 100),
        makeCategory("analytics-readiness", score, 100),
        makeCategory("ux-bridge", score, 100),
      ];
      expect(calculateOverallScore(categories).grade).toBe(expected);
    }
  });

  it("handles empty categories", () => {
    const { score, grade } = calculateOverallScore([]);
    expect(score).toBe(0);
    expect(grade).toBe("F");
  });
});

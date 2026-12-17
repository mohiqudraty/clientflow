import { describe, expect, it } from "vitest";
import { scoreDealOpportunity } from "@/lib/analytics/predictive";

describe("predictive sales intelligence engine", () => {
  it("flags stale deals as HIGH risk and reduces probability with clear factors", () => {
    const result = scoreDealOpportunity({
      stageDefaultProbability: 60,
      historicalOrgWinRate: null,
      closedDealSampleSize: 1,
      daysSinceLastActivity: 19,
      dealAgeDays: 30,
      daysUntilExpectedClose: 10,
      activityCount: 1,
      hasCustomerLinked: true,
      hasOpenNextTask: false,
      status: "OPEN",
    });

    expect(result.isInactive).toBe(true);
    expect(result.riskLevel).toBe("HIGH");
    expect(result.estimatedProbability).toBeLessThan(60);
    expect(result.factors.some((f) => f.label === "Stale opportunity")).toBe(
      true
    );
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it("rewards active, well-managed deals with LOW risk and clamped score", () => {
    const result = scoreDealOpportunity({
      stageDefaultProbability: 80,
      historicalOrgWinRate: 75,
      closedDealSampleSize: 10,
      daysSinceLastActivity: 1,
      dealAgeDays: 14,
      daysUntilExpectedClose: 8,
      activityCount: 5,
      hasCustomerLinked: true,
      hasOpenNextTask: true,
      status: "OPEN",
    });

    expect(result.isInactive).toBe(false);
    expect(result.riskLevel).toBe("LOW");
    expect(result.estimatedProbability).toBeGreaterThanOrEqual(80);
    expect(result.estimatedProbability).toBeLessThanOrEqual(95);
  });
});

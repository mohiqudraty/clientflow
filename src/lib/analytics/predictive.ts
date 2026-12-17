export interface PredictionFactor {
  label: string;
  impact: number;
  direction: "positive" | "negative" | "neutral";
  detail: string;
}

export interface DealScoringInput {
  stageDefaultProbability: number;
  historicalOrgWinRate: number | null;
  closedDealSampleSize: number;
  daysSinceLastActivity: number;
  dealAgeDays: number;
  daysUntilExpectedClose: number | null;
  activityCount: number;
  hasCustomerLinked: boolean;
  hasOpenNextTask: boolean;
  status: "OPEN" | "WON" | "LOST";
}

export interface DealPredictionResult {
  estimatedProbability: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  isInactive: boolean;
  factors: PredictionFactor[];
  recommendations: string[];
  disclaimer: string;
}

const DISCLAIMER =
  "Statistical estimate derived from stage progression, historical win rate, and recent activity signals — not a guaranteed outcome.";

export function scoreDealOpportunity(
  input: DealScoringInput
): DealPredictionResult {
  if (input.status === "WON") {
    return {
      estimatedProbability: 100,
      riskLevel: "LOW",
      isInactive: false,
      factors: [
        {
          label: "Deal closed won",
          impact: 0,
          direction: "positive",
          detail: "Opportunity has already been won.",
        },
      ],
      recommendations: ["Schedule onboarding handoff and kickoff call."],
      disclaimer: DISCLAIMER,
    };
  }

  if (input.status === "LOST") {
    return {
      estimatedProbability: 0,
      riskLevel: "HIGH",
      isInactive: false,
      factors: [
        {
          label: "Deal closed lost",
          impact: 0,
          direction: "negative",
          detail: "Opportunity was marked closed lost.",
        },
      ],
      recommendations: ["Review lost reason and schedule a 90-day re-engagement check."],
      disclaimer: DISCLAIMER,
    };
  }

  let score = input.stageDefaultProbability;
  const factors: PredictionFactor[] = [
    {
      label: "Pipeline stage baseline",
      impact: input.stageDefaultProbability,
      direction: "neutral",
      detail: `Current stage carries a ${input.stageDefaultProbability}% base conversion probability.`,
    },
  ];
  const recommendations: string[] = [];

  // Blend organization historical win rate when sample size >= 3 closed deals
  if (
    input.historicalOrgWinRate !== null &&
    input.closedDealSampleSize >= 3
  ) {
    const delta = Math.round(
      (input.historicalOrgWinRate - input.stageDefaultProbability) * 0.25
    );
    if (delta !== 0) {
      score += delta;
      factors.push({
        label: "Historical org win rate",
        impact: delta,
        direction: delta > 0 ? "positive" : "negative",
        detail: `Org historical win rate is ${Math.round(input.historicalOrgWinRate)}% across ${input.closedDealSampleSize} closed deals.`,
      });
    }
  }

  // Activity freshness decay
  const isInactive = input.daysSinceLastActivity >= 14;
  if (input.daysSinceLastActivity >= 21) {
    score -= 26;
    factors.push({
      label: "Severe inactivity",
      impact: -26,
      direction: "negative",
      detail: `No logged activity for ${input.daysSinceLastActivity} days.`,
    });
    recommendations.push(
      "Re-engage the primary stakeholder immediately with a concise status check."
    );
  } else if (input.daysSinceLastActivity >= 14) {
    score -= 18;
    factors.push({
      label: "Stale opportunity",
      impact: -18,
      direction: "negative",
      detail: `No activity logged in ${input.daysSinceLastActivity} days (14-day threshold).`,
    });
    recommendations.push(
      "Log a follow-up call or email to re-establish momentum."
    );
  } else if (input.daysSinceLastActivity >= 7) {
    score -= 8;
    factors.push({
      label: "Cooling engagement",
      impact: -8,
      direction: "negative",
      detail: `Last touchpoint was ${input.daysSinceLastActivity} days ago.`,
    });
  } else {
    score += 4;
    factors.push({
      label: "Recent activity",
      impact: 4,
      direction: "positive",
      detail: `Active touchpoint within the last ${input.daysSinceLastActivity} day(s).`,
    });
  }

  // Engagement depth
  if (input.activityCount >= 3) {
    score += 6;
    factors.push({
      label: "Strong engagement history",
      impact: 6,
      direction: "positive",
      detail: `${input.activityCount} interactions logged on this deal.`,
    });
  }

  // Expected close date hygiene
  if (input.daysUntilExpectedClose !== null && input.daysUntilExpectedClose < 0) {
    score -= 12;
    factors.push({
      label: "Past expected close date",
      impact: -12,
      direction: "negative",
      detail: `Expected close date passed ${Math.abs(input.daysUntilExpectedClose)} day(s) ago.`,
    });
    recommendations.push("Confirm revised timeline and update expected close date.");
  } else if (input.daysUntilExpectedClose === null) {
    score -= 4;
    factors.push({
      label: "Missing close date",
      impact: -4,
      direction: "negative",
      detail: "No target close date has been set.",
    });
    recommendations.push("Set a realistic expected close date with the buyer.");
  }

  // Hygiene signals
  if (!input.hasCustomerLinked) {
    score -= 6;
    factors.push({
      label: "No linked customer account",
      impact: -6,
      direction: "negative",
      detail: "Deal is not linked to a customer record.",
    });
    recommendations.push("Link this deal to a primary customer account.");
  }

  if (input.hasOpenNextTask) {
    score += 4;
    factors.push({
      label: "Next step scheduled",
      impact: 4,
      direction: "positive",
      detail: "At least one open follow-up task is scheduled.",
    });
  } else {
    score -= 5;
    factors.push({
      label: "No open follow-up task",
      impact: -5,
      direction: "negative",
      detail: "No upcoming task is assigned to advance this deal.",
    });
    recommendations.push("Create a concrete next-step task with a due date.");
  }

  const estimatedProbability = Math.max(5, Math.min(95, Math.round(score)));

  const riskLevel: "LOW" | "MEDIUM" | "HIGH" =
    isInactive ||
    estimatedProbability < 35 ||
    (input.daysUntilExpectedClose !== null && input.daysUntilExpectedClose < -7)
      ? "HIGH"
      : estimatedProbability < 60 || input.daysSinceLastActivity >= 7
        ? "MEDIUM"
        : "LOW";

  if (recommendations.length === 0) {
    recommendations.push(
      "Maintain weekly cadence and confirm decision-maker sign-off criteria."
    );
  }

  return {
    estimatedProbability,
    riskLevel,
    isInactive,
    factors,
    recommendations,
    disclaimer: DISCLAIMER,
  };
}

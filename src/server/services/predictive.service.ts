import "server-only";
import { DealStatus, TaskStatus } from "@prisma/client";
import {
  scoreDealOpportunity,
  type DealPredictionResult,
} from "@/lib/analytics/predictive";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import type { TenantContext } from "@/types";

const DAY_MS = 24 * 60 * 60 * 1000;

async function getOrgHistoricalWinRate(organizationId: string) {
  const [wonCount, lostCount] = await Promise.all([
    prisma.deal.count({
      where: { organizationId, deletedAt: null, status: DealStatus.WON },
    }),
    prisma.deal.count({
      where: { organizationId, deletedAt: null, status: DealStatus.LOST },
    }),
  ]);

  const totalClosed = wonCount + lostCount;
  return {
    closedDealSampleSize: totalClosed,
    historicalOrgWinRate: totalClosed > 0 ? (wonCount / totalClosed) * 100 : null,
  };
}

export async function getDealPrediction(
  ctx: TenantContext,
  dealId: string
): Promise<DealPredictionResult | null> {
  assertPermission(ctx, PERMISSIONS.ANALYTICS_READ);

  const [deal, history] = await Promise.all([
    prisma.deal.findFirst({
      where: {
        id: dealId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: {
        stage: { select: { defaultProbability: true } },
        _count: {
          select: {
            activities: true,
            tasks: {
              where: {
                deletedAt: null,
                status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
              },
            },
          },
        },
      },
    }),
    getOrgHistoricalWinRate(ctx.organizationId),
  ]);

  if (!deal) return null;

  const now = Date.now();
  const daysSinceLastActivity = Math.max(
    0,
    Math.floor((now - deal.lastActivityAt.getTime()) / DAY_MS)
  );
  const dealAgeDays = Math.max(
    0,
    Math.floor((now - deal.createdAt.getTime()) / DAY_MS)
  );
  const daysUntilExpectedClose = deal.expectedCloseDate
    ? Math.floor((deal.expectedCloseDate.getTime() - now) / DAY_MS)
    : null;

  return scoreDealOpportunity({
    stageDefaultProbability: deal.stage.defaultProbability,
    historicalOrgWinRate: history.historicalOrgWinRate,
    closedDealSampleSize: history.closedDealSampleSize,
    daysSinceLastActivity,
    dealAgeDays,
    daysUntilExpectedClose,
    activityCount: deal._count.activities,
    hasCustomerLinked: Boolean(deal.customerId),
    hasOpenNextTask: deal._count.tasks > 0,
    status: deal.status,
  });
}

export async function getPipelinePredictions(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.ANALYTICS_READ);

  const [openDeals, history] = await Promise.all([
    prisma.deal.findMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        status: DealStatus.OPEN,
      },
      include: {
        stage: { select: { name: true, defaultProbability: true } },
        customer: { select: { name: true, company: true } },
        owner: { select: { name: true } },
        _count: {
          select: {
            activities: true,
            tasks: {
              where: {
                deletedAt: null,
                status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
              },
            },
          },
        },
      },
      orderBy: { value: "desc" },
    }),
    getOrgHistoricalWinRate(ctx.organizationId),
  ]);

  const now = Date.now();

  const scored = openDeals.map((deal) => {
    const daysSinceLastActivity = Math.max(
      0,
      Math.floor((now - deal.lastActivityAt.getTime()) / DAY_MS)
    );
    const dealAgeDays = Math.max(
      0,
      Math.floor((now - deal.createdAt.getTime()) / DAY_MS)
    );
    const daysUntilExpectedClose = deal.expectedCloseDate
      ? Math.floor((deal.expectedCloseDate.getTime() - now) / DAY_MS)
      : null;

    const prediction = scoreDealOpportunity({
      stageDefaultProbability: deal.stage.defaultProbability,
      historicalOrgWinRate: history.historicalOrgWinRate,
      closedDealSampleSize: history.closedDealSampleSize,
      daysSinceLastActivity,
      dealAgeDays,
      daysUntilExpectedClose,
      activityCount: deal._count.activities,
      hasCustomerLinked: Boolean(deal.customerId),
      hasOpenNextTask: deal._count.tasks > 0,
      status: deal.status,
    });

    return {
      dealId: deal.id,
      title: deal.title,
      value: Number(deal.value),
      currency: deal.currency,
      stageName: deal.stage.name,
      customerLabel: deal.customer?.company ?? deal.customer?.name ?? "Unlinked",
      ownerName: deal.owner?.name ?? "Unassigned",
      daysSinceLastActivity,
      prediction,
    };
  });

  const atRiskDeals = scored.filter(
    (item) => item.prediction.riskLevel === "HIGH" || item.prediction.isInactive
  );
  const predictedWeightedRevenue = scored.reduce(
    (sum, item) => sum + item.value * (item.prediction.estimatedProbability / 100),
    0
  );

  return {
    historicalOrgWinRate: history.historicalOrgWinRate,
    closedDealSampleSize: history.closedDealSampleSize,
    totalOpenDeals: scored.length,
    atRiskCount: atRiskDeals.length,
    predictedWeightedRevenue,
    deals: scored,
  };
}

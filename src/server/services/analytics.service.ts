import "server-only";
import { DealStatus, LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import { getPipelinePredictions } from "@/server/services/predictive.service";
import type { TenantContext } from "@/types";

export async function getSalesAnalytics(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.ANALYTICS_READ);

  const orgId = ctx.organizationId;

  const [organization, stages, deals, leads, predictions] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { currency: true },
    }),
    prisma.pipelineStage.findMany({
      where: { organizationId: orgId },
      orderBy: { position: "asc" },
    }),
    prisma.deal.findMany({
      where: { organizationId: orgId, deletedAt: null },
      include: {
        stage: { select: { id: true, name: true, color: true } },
        owner: { select: { id: true, name: true } },
      },
    }),
    prisma.lead.findMany({
      where: { organizationId: orgId, deletedAt: null },
      select: { source: true, status: true },
    }),
    getPipelinePredictions(ctx),
  ]);

  // 1. Pipeline Funnel by Stage
  const stageMap = new Map<
    string,
    { name: string; color: string; count: number; totalValue: number; weightedValue: number }
  >();
  for (const s of stages) {
    if (!stageMap.has(s.name)) {
      stageMap.set(s.name, {
        name: s.name,
        color: s.color,
        count: 0,
        totalValue: 0,
        weightedValue: 0,
      });
    }
  }

  for (const d of deals) {
    const entry = stageMap.get(d.stage.name) ?? {
      name: d.stage.name,
      color: d.stage.color,
      count: 0,
      totalValue: 0,
      weightedValue: 0,
    };
    const val = Number(d.value);
    entry.count += 1;
    entry.totalValue += val;
    entry.weightedValue += Math.round(val * (d.probability / 100));
    stageMap.set(d.stage.name, entry);
  }

  // 2. Lead Source Attribution
  const sourceMap = new Map<
    string,
    { source: string; total: number; converted: number }
  >();
  for (const l of leads) {
    const key = l.source.replace(/_/g, " ");
    const entry = sourceMap.get(key) ?? { source: key, total: 0, converted: 0 };
    entry.total += 1;
    if (l.status === LeadStatus.CONVERTED) entry.converted += 1;
    sourceMap.set(key, entry);
  }

  // 3. Sales Rep Leaderboard
  const repMap = new Map<
    string,
    { name: string; openDeals: number; wonDeals: number; openPipeline: number; wonRevenue: number }
  >();
  for (const d of deals) {
    const key = d.owner?.id ?? "unassigned";
    const entry = repMap.get(key) ?? {
      name: d.owner?.name ?? "Unassigned",
      openDeals: 0,
      wonDeals: 0,
      openPipeline: 0,
      wonRevenue: 0,
    };
    const val = Number(d.value);
    if (d.status === DealStatus.OPEN) {
      entry.openDeals += 1;
      entry.openPipeline += val;
    } else if (d.status === DealStatus.WON) {
      entry.wonDeals += 1;
      entry.wonRevenue += val;
    }
    repMap.set(key, entry);
  }

  const totalWon = deals
    .filter((d) => d.status === DealStatus.WON)
    .reduce((sum, d) => sum + Number(d.value), 0);
  const totalOpen = deals
    .filter((d) => d.status === DealStatus.OPEN)
    .reduce((sum, d) => sum + Number(d.value), 0);
  const wonCount = deals.filter((d) => d.status === DealStatus.WON).length;
  const lostCount = deals.filter((d) => d.status === DealStatus.LOST).length;
  const winRate =
    wonCount + lostCount > 0
      ? Math.round((wonCount / (wonCount + lostCount)) * 100)
      : null;

  return {
    currency: organization?.currency ?? "USD",
    summary: {
      totalOpenPipeline: totalOpen,
      predictedWeightedRevenue: Math.round(predictions.predictedWeightedRevenue),
      totalWonRevenue: totalWon,
      winRate,
      atRiskCount: predictions.atRiskCount,
      totalLeads: leads.length,
    },
    funnelByStage: Array.from(stageMap.values()),
    leadsBySource: Array.from(sourceMap.values()).sort(
      (a, b) => b.total - a.total
    ),
    repLeaderboard: Array.from(repMap.values()).sort(
      (a, b) => b.wonRevenue + b.openPipeline - (a.wonRevenue + a.openPipeline)
    ),
    scoredDeals: predictions.deals,
  };
}

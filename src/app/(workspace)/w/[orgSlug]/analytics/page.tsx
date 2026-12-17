import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalyticsDashboard } from "@/features/analytics/components/analytics-dashboard";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { requireTenantPage } from "@/lib/permissions/guard";
import { getSalesAnalytics } from "@/server/services/analytics.service";

export const metadata: Metadata = {
  title: "Sales Analytics",
};

async function AnalyticsPageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.ANALYTICS_READ);
  const data = await getSalesAnalytics(ctx);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Sales Analytics &amp; Forecasting
        </h1>
        <p className="text-sm text-muted-foreground">
          Pipeline funnel velocity, lead attribution, rep performance, and explainable risk signals.
        </p>
      </div>

      <AnalyticsDashboard
        orgSlug={orgSlug}
        currency={data.currency}
        summary={data.summary}
        funnelByStage={data.funnelByStage}
        leadsBySource={data.leadsBySource}
        repLeaderboard={data.repLeaderboard}
        scoredDeals={data.scoredDeals}
      />
    </div>
  );
}

export default function AnalyticsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="h-72 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <AnalyticsPageContent params={params} />
    </Suspense>
  );
}

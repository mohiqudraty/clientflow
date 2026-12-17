import {
  Activity,
  AlertTriangle,
  CheckSquare,
  DollarSign,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireTenantPage } from "@/lib/permissions/guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getWorkspaceDashboardData } from "@/server/services/organization.service";

export const metadata: Metadata = {
  title: "Workspace Dashboard",
};

async function DashboardContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug);
  const data = await getWorkspaceDashboardData(ctx);
  const currency = data.organization?.currency ?? "USD";

  const kpiCards = [
    {
      label: "Open Pipeline",
      value: formatCurrency(data.kpis.openPipelineValue, currency),
      subtext: `Weighted forecast: ${formatCurrency(data.kpis.weightedForecast, currency)}`,
      icon: DollarSign,
    },
    {
      label: "Won Revenue",
      value: formatCurrency(data.kpis.wonRevenue, currency),
      subtext: `${data.kpis.wonDealCount} closed-won deal${data.kpis.wonDealCount === 1 ? "" : "s"}`,
      icon: TrendingUp,
    },
    {
      label: "Active Customers",
      value: String(data.kpis.customerCount),
      subtext: `${data.kpis.openLeadCount} active lead${data.kpis.openLeadCount === 1 ? "" : "s"} in queue`,
      icon: Users,
    },
    {
      label: "Open Tasks",
      value: String(data.kpis.openTaskCount),
      subtext:
        data.kpis.overdueTaskCount > 0
          ? `${data.kpis.overdueTaskCount} overdue`
          : "All tasks on schedule",
      icon: CheckSquare,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {data.organization?.name} Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Live multi-tenant revenue snapshot scoped exclusively to this workspace.
          </p>
        </div>
        <Badge variant="success">Tenant Isolated</Badge>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="font-medium">
                  {card.label}
                </CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                  <Icon className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {card.subtext}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Open Deals */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Top Open Opportunities</CardTitle>
                <CardDescription>
                  Active deals ranked by value with inactivity signals.
                </CardDescription>
              </div>
              <Target className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {data.openDeals.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No open deals yet. Deals added to your pipeline will appear here.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {data.openDeals.map((deal) => (
                  <div
                    key={deal.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/w/${orgSlug}/deals/${deal.id}`}
                          className="font-medium text-sm text-foreground hover:text-brand hover:underline truncate"
                        >
                          {deal.title}
                        </Link>
                        {deal.isStale && (
                          <Badge variant="warning" className="gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Inactive 14d+
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {deal.customerLabel} · Owner: {deal.ownerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant="outline">{deal.stageName}</Badge>
                      <div className="text-right">
                        <p className="text-sm font-semibold">
                          {formatCurrency(deal.value, deal.currency)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {deal.probability}% prob.
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Recent Activity</CardTitle>
                <CardDescription>
                  Latest timeline events in this organization.
                </CardDescription>
              </div>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {data.recentActivities.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                No activity recorded yet.
              </div>
            ) : (
              <div className="space-y-4">
                {data.recentActivities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-foreground leading-snug">
                        {act.title}
                      </p>
                      {act.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {act.description}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        {act.actorName} · {formatDate(act.occurredAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function WorkspaceDashboardPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-8 w-56 animate-pulse rounded-md bg-muted" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
      }
    >
      <DashboardContent params={params} />
    </Suspense>
  );
}

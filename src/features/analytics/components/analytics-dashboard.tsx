"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface AnalyticsDashboardProps {
  orgSlug: string;
  currency: string;
  summary: {
    totalOpenPipeline: number;
    predictedWeightedRevenue: number;
    totalWonRevenue: number;
    winRate: number | null;
    atRiskCount: number;
    totalLeads: number;
  };
  funnelByStage: {
    name: string;
    color: string;
    count: number;
    totalValue: number;
    weightedValue: number;
  }[];
  leadsBySource: {
    source: string;
    total: number;
    converted: number;
  }[];
  repLeaderboard: {
    name: string;
    openDeals: number;
    wonDeals: number;
    openPipeline: number;
    wonRevenue: number;
  }[];
  scoredDeals: {
    dealId: string;
    title: string;
    value: number;
    currency: string;
    stageName: string;
    customerLabel: string;
    ownerName: string;
    daysSinceLastActivity: number;
    prediction: {
      estimatedProbability: number;
      riskLevel: "LOW" | "MEDIUM" | "HIGH";
      isInactive: boolean;
    };
  }[];
}

export function AnalyticsDashboard({
  orgSlug,
  currency,
  summary,
  funnelByStage,
  leadsBySource,
  repLeaderboard,
  scoredDeals,
}: AnalyticsDashboardProps) {
  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription>Open Pipeline</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(summary.totalOpenPipeline, currency)}
            </p>
            <p className="text-xs text-muted-foreground mt-1 tabular-nums">
              Predictive weighted:{" "}
              {formatCurrency(summary.predictedWeightedRevenue, currency)}
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription>Closed Won Revenue</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatCurrency(summary.totalWonRevenue, currency)}
            </p>
            <p className="text-xs text-muted-foreground mt-1 tabular-nums">
              Historical win rate:{" "}
              {summary.winRate !== null ? `${summary.winRate}%` : "N/A"}
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription>At-Risk Open Deals</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-amber-600 tabular-nums">
              {summary.atRiskCount}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Flagged by inactivity or low win signals
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription>Total Leads Captured</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{summary.totalLeads}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Across {leadsBySource.length} acquisition channel
              {leadsBySource.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Pipeline Value by Stage</CardTitle>
            <CardDescription>
              Total value vs. probability-weighted forecast across stages.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelByStage}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="totalValue"
                  name="Total Value"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="weightedValue"
                  name="Weighted"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Lead Source Attribution</CardTitle>
            <CardDescription>
              Captured leads vs. converted accounts by source.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {leadsBySource.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No lead data available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadsBySource}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="total"
                    name="Total Leads"
                    fill="#334155"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="converted"
                    name="Converted"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Predictive Pipeline Health & Rep Leaderboard */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">
              Predictive Pipeline Health
            </CardTitle>
            <CardDescription>
              Explainable win estimates for all open deals (statistical estimates, not guarantees).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {scoredDeals.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open deals.</p>
            ) : (
              <div className="divide-y divide-border">
                {scoredDeals.map((item) => (
                  <div
                    key={item.dealId}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/w/${orgSlug}/deals/${item.dealId}`}
                          className="text-sm font-medium text-foreground hover:text-brand hover:underline truncate"
                        >
                          {item.title}
                        </Link>
                        {item.prediction.isInactive && (
                          <Badge variant="warning" className="gap-1 text-[10px]">
                            <AlertTriangle className="h-3 w-3" />
                            {item.daysSinceLastActivity}d idle
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.customerLabel} · {item.stageName} · {item.ownerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge
                        variant={
                          item.prediction.riskLevel === "HIGH"
                            ? "destructive"
                            : item.prediction.riskLevel === "MEDIUM"
                              ? "warning"
                              : "success"
                        }
                      >
                        {item.prediction.estimatedProbability}% est.
                      </Badge>
                      <span className="text-sm font-semibold">
                        {formatCurrency(item.value, item.currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Rep Leaderboard</CardTitle>
            <CardDescription>Won revenue and active pipeline by owner.</CardDescription>
          </CardHeader>
          <CardContent>
            {repLeaderboard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No deal owners yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {repLeaderboard.map((rep) => (
                  <div
                    key={rep.name}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0 text-sm"
                  >
                    <div>
                      <p className="font-medium">{rep.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {rep.wonDeals} won · {rep.openDeals} open
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-700">
                        {formatCurrency(rep.wonRevenue, currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(rep.openPipeline, currency)} open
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

import {
  Activity,
  ArrowLeft,
  Building2,
  Calendar,
  DollarSign,
  Percent,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EntityEngagementBar } from "@/features/activities/components/entity-engagement-bar";
import { AiAssistantPanel } from "@/features/ai/components/ai-assistant-panel";
import { DealPredictionCard } from "@/features/analytics/components/deal-prediction-card";
import { DealStageStepper } from "@/features/deals/components/deal-stage-stepper";
import { isAiProviderConfigured } from "@/lib/ai/provider";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getDealById } from "@/server/services/deal.service";
import { getDealPrediction } from "@/server/services/predictive.service";

export const metadata: Metadata = {
  title: "Deal Details",
};

async function DealDetailContent({
  params,
}: {
  params: Promise<{ orgSlug: string; dealId: string }>;
}) {
  const { orgSlug, dealId } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.DEALS_READ);
  const [deal, prediction] = await Promise.all([
    getDealById(ctx, dealId),
    hasPermission(ctx, PERMISSIONS.ANALYTICS_READ)
      ? getDealPrediction(ctx, dealId)
      : Promise.resolve(null),
  ]);

  if (!deal) {
    notFound();
  }

  const value = Number(deal.value);
  const weighted = value * (deal.probability / 100);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/w/${orgSlug}/pipeline`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sales Pipeline
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {deal.title}
              </h1>
              <Badge
                variant={
                  deal.status === "WON"
                    ? "success"
                    : deal.status === "LOST"
                      ? "destructive"
                      : "default"
                }
              >
                {deal.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Pipeline: {deal.pipeline.name} · Owner:{" "}
              {deal.owner?.name ?? "Unassigned"}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Stage Stepper */}
      <DealStageStepper
        orgSlug={orgSlug}
        dealId={deal.id}
        dealTitle={deal.title}
        currentStageId={deal.stageId}
        stages={deal.pipeline.stages.map((s) => ({
          id: s.id,
          name: s.name,
          color: s.color,
          isWon: s.isWon,
          isLost: s.isLost,
        }))}
        canUpdate={hasPermission(ctx, PERMISSIONS.DEALS_UPDATE)}
        canDelete={hasPermission(ctx, PERMISSIONS.DEALS_DELETE)}
      />

      {/* Metric Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <DollarSign className="h-5 w-5 text-brand" />
            <div>
              <p className="text-xs text-muted-foreground">Deal Value</p>
              <p className="text-lg font-semibold">
                {formatCurrency(value, deal.currency)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Percent className="h-5 w-5 text-indigo-500" />
            <div>
              <p className="text-xs text-muted-foreground">
                Weighted ({deal.probability}%)
              </p>
              <p className="text-lg font-semibold">
                {formatCurrency(weighted, deal.currency)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Calendar className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Expected Close</p>
              <p className="text-sm font-semibold">
                {deal.expectedCloseDate
                  ? formatDate(deal.expectedCloseDate)
                  : "Not set"}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Building2 className="h-5 w-5 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Customer</p>
              {deal.customer ? (
                <Link
                  href={`/w/${orgSlug}/customers/${deal.customer.id}`}
                  className="block truncate text-sm font-semibold text-brand hover:underline"
                >
                  {deal.customer.company ?? deal.customer.name}
                </Link>
              ) : (
                <p className="text-sm text-muted-foreground">Unlinked</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {deal.lostReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <strong>Lost reason:</strong> {deal.lostReason}
        </div>
      )}

      {/* Predictive Intelligence & AI Assistant */}
      <div className="grid gap-6 lg:grid-cols-2">
        {prediction && <DealPredictionCard prediction={prediction} />}
        {hasPermission(ctx, PERMISSIONS.AI_USE) && (
          <AiAssistantPanel
            orgSlug={orgSlug}
            aiConfigured={isAiProviderConfigured()}
            dealId={deal.id}
            customerId={deal.customerId ?? undefined}
          />
        )}
      </div>

      {/* Notes + Activity Timeline */}
      {hasPermission(ctx, PERMISSIONS.ACTIVITIES_WRITE) && (
        <EntityEngagementBar
          orgSlug={orgSlug}
          dealId={deal.id}
          customerId={deal.customerId ?? undefined}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Deal Notes</CardTitle>
            <CardDescription>Context and key milestones.</CardDescription>
          </CardHeader>
          <CardContent>
            {deal.notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No notes yet. Notes added in Phase 8 will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {deal.notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-border bg-muted/30 p-3 text-sm"
                  >
                    <p className="whitespace-pre-wrap">{note.content}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {note.author?.name ?? "System"} ·{" "}
                      {formatDate(note.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Activity Timeline</CardTitle>
                <CardDescription>
                  Stage transitions, meetings, and deal history.
                </CardDescription>
              </div>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {deal.activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <div className="space-y-4">
                {deal.activities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                    <div>
                      <p className="font-medium leading-snug">{act.title}</p>
                      {act.description && (
                        <p className="text-xs text-muted-foreground">
                          {act.description}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        {act.actor?.name ?? "System"} ·{" "}
                        {formatDate(act.occurredAt)}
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

export default function DealDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; dealId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <DealDetailContent params={params} />
    </Suspense>
  );
}

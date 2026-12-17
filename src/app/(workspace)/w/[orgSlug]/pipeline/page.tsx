import type { Metadata } from "next";
import { Suspense } from "react";
import { KanbanBoard } from "@/features/deals/components/kanban-board";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { getPipelineBoardData } from "@/server/services/deal.service";

export const metadata: Metadata = {
  title: "Sales Pipeline",
};

async function PipelinePageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.DEALS_READ);
  const data = await getPipelineBoardData(ctx);

  if (!data.activePipeline) {
    return (
      <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
        No sales pipeline configured for this organization.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {data.activePipeline.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Drag deals across stages to update probability, close status, and
          forecast weighting in real time.
        </p>
      </div>

      <KanbanBoard
        orgSlug={orgSlug}
        currency={data.currency}
        pipelineId={data.activePipeline.id}
        stages={data.activePipeline.stages}
        initialDeals={data.deals}
        customers={data.customers}
        members={data.members}
        canCreate={hasPermission(ctx, PERMISSIONS.DEALS_CREATE)}
        canUpdate={hasPermission(ctx, PERMISSIONS.DEALS_UPDATE)}
      />
    </div>
  );
}

export default function PipelinePage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-52 animate-pulse rounded bg-muted" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-96 w-72 shrink-0 animate-pulse rounded-xl bg-muted"
              />
            ))}
          </div>
        </div>
      }
    >
      <PipelinePageContent params={params} />
    </Suspense>
  );
}

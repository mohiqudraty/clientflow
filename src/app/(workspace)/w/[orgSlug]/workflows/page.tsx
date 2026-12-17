import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkflowsView } from "@/features/workflows/components/workflows-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { listWorkflowsOverview } from "@/server/services/workflow.service";

export const metadata: Metadata = {
  title: "Workflow Automation",
};

async function WorkflowsPageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.WORKFLOWS_READ);
  const data = await listWorkflowsOverview(ctx);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Workflow Automation
        </h1>
        <p className="text-sm text-muted-foreground">
          Automate lead routing, follow-up tasks, and alerts with safe, event-driven rules.
        </p>
      </div>

      <WorkflowsView
        orgSlug={orgSlug}
        plan={data.plan}
        workflowLimit={data.workflowLimit}
        canWrite={hasPermission(ctx, PERMISSIONS.WORKFLOWS_WRITE)}
        canDelete={hasPermission(ctx, PERMISSIONS.WORKFLOWS_DELETE)}
        workflows={data.workflows}
        executions={data.executions}
        members={data.members}
      />
    </div>
  );
}

export default function WorkflowsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-52 animate-pulse rounded bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <WorkflowsPageContent params={params} />
    </Suspense>
  );
}

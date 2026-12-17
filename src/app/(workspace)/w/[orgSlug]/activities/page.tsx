import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivitiesView } from "@/features/activities/components/activities-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { listOrganizationActivities } from "@/server/services/engagement.service";

export const metadata: Metadata = {
  title: "Activities",
};

async function ActivitiesPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ orgSlug }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.ACTIVITIES_READ);
  const type = sp.type ?? "";
  const data = await listOrganizationActivities(ctx, { type });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Activity Timeline
        </h1>
        <p className="text-sm text-muted-foreground">
          Unified chronological stream of customer interactions, deals, notes, and tasks.
        </p>
      </div>

      <ActivitiesView
        orgSlug={orgSlug}
        activeType={type}
        canWrite={hasPermission(ctx, PERMISSIONS.ACTIVITIES_WRITE)}
        activities={data.activities}
        customers={data.customers}
        deals={data.deals}
      />
    </div>
  );
}

export default function ActivitiesPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 animate-pulse rounded bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <ActivitiesPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

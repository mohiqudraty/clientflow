import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsView } from "@/features/leads/components/leads-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { listLeads } from "@/server/services/lead.service";

export const metadata: Metadata = {
  title: "Leads",
};

async function LeadsPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
    source?: string;
    archived?: string;
    page?: string;
  }>;
}) {
  const [{ orgSlug }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.LEADS_READ);

  const page = Number(sp.page ?? "1") || 1;
  const archived = sp.archived === "1";
  const result = await listLeads(ctx, {
    search: sp.search,
    status: sp.status,
    source: sp.source,
    archived,
    page,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <p className="text-sm text-muted-foreground">
          Capture, score, qualify, and convert prospects into customers and pipeline deals.
        </p>
      </div>

      <LeadsView
        orgSlug={orgSlug}
        canCreate={hasPermission(ctx, PERMISSIONS.LEADS_CREATE)}
        canDelete={hasPermission(ctx, PERMISSIONS.LEADS_DELETE)}
        leads={result.items.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        }))}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        initialSearch={sp.search ?? ""}
        initialStatus={sp.status ?? ""}
        initialSource={sp.source ?? ""}
        initialArchived={archived}
        members={result.members}
      />
    </div>
  );
}

export default function LeadsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
    source?: string;
    archived?: string;
    page?: string;
  }>;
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
      <LeadsPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

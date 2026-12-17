import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomersView } from "@/features/customers/components/customers-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { listCustomers } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Customers",
};

async function CustomersPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
    archived?: string;
    page?: string;
  }>;
}) {
  const [{ orgSlug }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.CUSTOMERS_READ);

  const page = Number(sp.page ?? "1") || 1;
  const archived = sp.archived === "1";
  const result = await listCustomers(ctx, {
    search: sp.search,
    status: sp.status,
    archived,
    page,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
        <p className="text-sm text-muted-foreground">
          Manage your organization&apos;s accounts, contacts, and relationship history.
        </p>
      </div>

      <CustomersView
        orgSlug={orgSlug}
        canCreate={hasPermission(ctx, PERMISSIONS.CUSTOMERS_CREATE)}
        canDelete={hasPermission(ctx, PERMISSIONS.CUSTOMERS_DELETE)}
        customers={result.items.map((c) => ({
          ...c,
          createdAt: c.createdAt.toISOString(),
        }))}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        initialSearch={sp.search ?? ""}
        initialStatus={sp.status ?? ""}
        initialArchived={archived}
        members={result.members}
      />
    </div>
  );
}

export default function CustomersPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{
    search?: string;
    status?: string;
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
      <CustomersPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

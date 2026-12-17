import type { Metadata } from "next";
import { Suspense } from "react";
import { BillingView } from "@/features/billing/components/billing-view";
import { getIntegrationReadiness } from "@/lib/env";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { getBillingOverview } from "@/server/services/billing.service";

export const metadata: Metadata = {
  title: "Subscription & Billing",
};

async function BillingPageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.BILLING_READ);
  const data = await getBillingOverview(ctx);
  const readiness = getIntegrationReadiness();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Subscription &amp; Billing
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your organization&apos;s plan tier, seat &amp; workflow limits, and invoice history.
        </p>
      </div>

      <BillingView
        orgSlug={orgSlug}
        canManage={hasPermission(ctx, PERMISSIONS.BILLING_MANAGE)}
        stripeConfigured={readiness.stripe}
        subscription={data.subscription}
        usage={data.usage}
        invoices={data.invoices}
      />
    </div>
  );
}

export default function BillingPage({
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
      <BillingPageContent params={params} />
    </Suspense>
  );
}

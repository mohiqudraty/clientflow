import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SettingsView } from "@/features/organizations/components/settings-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { getOrganizationSettings } from "@/server/services/settings.service";

export const metadata: Metadata = {
  title: "Organization Settings",
};

async function SettingsPageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.ORG_READ);
  const data = await getOrganizationSettings(ctx);

  if (!data.organization) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Organization Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure workspace preferences and inspect organization-level audit logs.
        </p>
      </div>

      <SettingsView
        orgSlug={orgSlug}
        canUpdate={hasPermission(ctx, PERMISSIONS.ORG_UPDATE)}
        canReadAudit={data.canReadAudit}
        organization={data.organization}
        auditLogs={data.auditLogs}
      />
    </div>
  );
}

export default function SettingsPage({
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
      <SettingsPageContent params={params} />
    </Suspense>
  );
}

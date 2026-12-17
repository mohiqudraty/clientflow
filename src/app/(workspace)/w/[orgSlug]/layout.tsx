import { Suspense, type ReactNode } from "react";
import {
  WorkspaceShell,
  type WorkspaceOption,
} from "@/features/organizations/components/workspace-shell";
import { requireAuthPage } from "@/lib/auth/session";
import {
  listUserOrganizations,
  requireTenantPage,
} from "@/lib/permissions/guard";
import { listUserNotifications } from "@/server/services/engagement.service";

async function WorkspaceLayoutGuard({
  params,
  children,
}: {
  params: Promise<{ orgSlug: string }>;
  children: ReactNode;
}) {
  const { orgSlug } = await params;
  const user = await requireAuthPage();

  const [ctx, organizations] = await Promise.all([
    requireTenantPage(orgSlug),
    listUserOrganizations(user.id),
  ]);

  const notifications = await listUserNotifications(ctx.organizationId, user.id);
  const activeOrg: WorkspaceOption =
    organizations.find((o) => o.id === ctx.organizationId) ?? organizations[0];

  return (
    <WorkspaceShell
      activeOrg={activeOrg}
      organizations={organizations}
      notifications={notifications}
      user={{
        name: user.name,
        email: user.email,
        isPlatformAdmin: user.isPlatformAdmin,
      }}
    >
      {children}
    </WorkspaceShell>
  );
}

export default function WorkspaceLayout({
  params,
  children,
}: {
  params: Promise<{ orgSlug: string }>;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
          Loading workspace...
        </div>
      }
    >
      <WorkspaceLayoutGuard params={params}>{children}</WorkspaceLayoutGuard>
    </Suspense>
  );
}

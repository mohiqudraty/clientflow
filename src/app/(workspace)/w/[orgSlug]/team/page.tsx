import type { Metadata } from "next";
import { Suspense } from "react";
import { TeamManager } from "@/features/team/components/team-manager";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { getTeamOverview } from "@/server/services/team.service";

export const metadata: Metadata = {
  title: "Team & Permissions",
};

async function TeamPageContent({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.TEAM_READ);
  const overview = await getTeamOverview(ctx);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Team &amp; Permissions
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage organization members, role-based permissions, and pending invitations.
        </p>
      </div>

      <TeamManager
        orgSlug={orgSlug}
        currentUserId={ctx.userId}
        currentUserRole={ctx.role}
        canInvite={hasPermission(ctx, PERMISSIONS.TEAM_INVITE)}
        canManage={hasPermission(ctx, PERMISSIONS.TEAM_MANAGE)}
        plan={overview.plan}
        seatLimit={overview.seatLimit}
        seatsUsed={overview.seatsUsed}
        members={overview.members.map((m) => ({
          ...m,
          joinedAt: m.joinedAt.toISOString(),
        }))}
        invitations={overview.invitations.map((inv) => ({
          ...inv,
          expiresAt: inv.expiresAt.toISOString(),
        }))}
      />
    </div>
  );
}

export default function TeamPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <TeamPageContent params={params} />
    </Suspense>
  );
}

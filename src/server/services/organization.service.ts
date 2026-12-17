import "server-only";
import { RoleKey, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  PERMISSION_CATALOG,
  ROLE_DISPLAY_META,
  ROLE_PERMISSION_MATRIX,
} from "@/lib/permissions/constants";
import type { CreateOrganizationInput } from "@/lib/validation/organization";
import type { TenantContext } from "@/types";

export class SlugConflictError extends Error {
  constructor(message = "This workspace URL is already taken") {
    super(message);
    this.name = "SlugConflictError";
  }
}

const DEFAULT_PIPELINE_STAGES = [
  { name: "Qualification", position: 0, defaultProbability: 15, color: "#64748b", isWon: false, isLost: false },
  { name: "Discovery", position: 1, defaultProbability: 35, color: "#3b82f6", isWon: false, isLost: false },
  { name: "Proposal", position: 2, defaultProbability: 60, color: "#6366f1", isWon: false, isLost: false },
  { name: "Negotiation", position: 3, defaultProbability: 80, color: "#f59e0b", isWon: false, isLost: false },
  { name: "Closed Won", position: 4, defaultProbability: 100, color: "#10b981", isWon: true, isLost: false },
  { name: "Closed Lost", position: 5, defaultProbability: 0, color: "#ef4444", isWon: false, isLost: true },
] as const;

/**
 * Atomically provisions a new multi-tenant organization workspace:
 * Organization -> System Roles & Permissions -> Owner Membership ->
 * Default Sales Pipeline & Stages -> Free Subscription -> AuditLog.
 */
export async function createOrganizationForUser(
  userId: string,
  input: CreateOrganizationInput
) {
  const existing = await prisma.organization.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });

  if (existing) {
    throw new SlugConflictError();
  }

  return prisma.$transaction(async (tx) => {
    // Ensure canonical permissions exist even on a fresh unseeded database
    const existingPerms = await tx.permission.findMany({
      select: { id: true, key: true },
    });
    const permissionMap = new Map(existingPerms.map((p) => [p.key, p.id]));

    for (const def of PERMISSION_CATALOG) {
      if (!permissionMap.has(def.key)) {
        const created = await tx.permission.create({ data: def });
        permissionMap.set(created.key, created.id);
      }
    }

    const organization = await tx.organization.create({
      data: {
        name: input.name,
        slug: input.slug,
        currency: input.currency,
        timezone: input.timezone,
        settings: {
          defaultDealCurrency: input.currency,
          staleDealDays: 14,
        },
      },
    });

    // Provision all 5 system roles for this organization
    let ownerRoleId = "";
    for (const roleKey of Object.keys(ROLE_PERMISSION_MATRIX) as RoleKey[]) {
      const meta = ROLE_DISPLAY_META[roleKey];
      const role = await tx.role.create({
        data: {
          organizationId: organization.id,
          key: roleKey,
          name: meta.name,
          description: meta.description,
          isSystem: true,
        },
      });

      if (roleKey === "OWNER") {
        ownerRoleId = role.id;
      }

      const permIds = ROLE_PERMISSION_MATRIX[roleKey]
        .map((key) => permissionMap.get(key))
        .filter((id): id is string => Boolean(id));

      if (permIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permIds.map((permissionId) => ({
            roleId: role.id,
            permissionId,
          })),
        });
      }
    }

    // Assign creator as OWNER
    await tx.membership.create({
      data: {
        userId,
        organizationId: organization.id,
        roleId: ownerRoleId,
      },
    });

    // Provision default sales pipeline & stages
    await tx.pipeline.create({
      data: {
        organizationId: organization.id,
        name: "Standard B2B Sales",
        description: "Default sales pipeline",
        isDefault: true,
        stages: {
          create: DEFAULT_PIPELINE_STAGES.map((stage) => ({
            organizationId: organization.id,
            ...stage,
          })),
        },
      },
    });

    // Provision Free plan subscription
    await tx.subscription.create({
      data: {
        organizationId: organization.id,
        plan: SubscriptionPlan.FREE,
        status: SubscriptionStatus.ACTIVE,
        provider: "MANUAL",
        seatLimit: 5,
        workflowLimit: 3,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        actorId: userId,
        action: "ORGANIZATION_CREATED",
        resourceType: "Organization",
        resourceId: organization.id,
        metadata: { name: organization.name, slug: organization.slug },
      },
    });

    return organization;
  });
}

export async function getWorkspaceDashboardData(ctx: TenantContext) {
  const orgId = ctx.organizationId;
  const now = new Date();

  const [
    organization,
    customerCount,
    openLeadCount,
    openDeals,
    wonDealsAgg,
    openTaskCount,
    overdueTaskCount,
    recentActivities,
  ] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: orgId },
      select: {
        id: true,
        name: true,
        slug: true,
        currency: true,
        subscription: { select: { plan: true, seatLimit: true } },
      },
    }),
    prisma.customer.count({
      where: { organizationId: orgId, deletedAt: null },
    }),
    prisma.lead.count({
      where: {
        organizationId: orgId,
        deletedAt: null,
        status: { notIn: ["CONVERTED", "UNQUALIFIED"] },
      },
    }),
    prisma.deal.findMany({
      where: { organizationId: orgId, deletedAt: null, status: "OPEN" },
      include: {
        stage: { select: { name: true, color: true } },
        customer: { select: { name: true, company: true } },
        owner: { select: { name: true } },
      },
      orderBy: { value: "desc" },
      take: 6,
    }),
    prisma.deal.aggregate({
      where: { organizationId: orgId, deletedAt: null, status: "WON" },
      _sum: { value: true },
      _count: { id: true },
    }),
    prisma.task.count({
      where: {
        organizationId: orgId,
        deletedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
    }),
    prisma.task.count({
      where: {
        organizationId: orgId,
        deletedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
        dueDate: { lt: now },
      },
    }),
    prisma.activity.findMany({
      where: { organizationId: orgId },
      include: {
        actor: { select: { name: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 8,
    }),
  ]);

  const openPipelineValue = openDeals.reduce(
    (sum, d) => sum + Number(d.value),
    0
  );
  const weightedForecast = openDeals.reduce(
    (sum, d) => sum + Number(d.value) * (d.probability / 100),
    0
  );
  const wonRevenue = Number(wonDealsAgg._sum.value ?? 0);
  const staleThresholdMs = 14 * 24 * 60 * 60 * 1000;

  return {
    organization,
    kpis: {
      customerCount,
      openLeadCount,
      openDealCount: openDeals.length,
      openPipelineValue,
      weightedForecast,
      wonRevenue,
      wonDealCount: wonDealsAgg._count.id,
      openTaskCount,
      overdueTaskCount,
    },
    openDeals: openDeals.map((d) => ({
      id: d.id,
      title: d.title,
      value: Number(d.value),
      currency: d.currency,
      probability: d.probability,
      stageName: d.stage.name,
      stageColor: d.stage.color,
      customerLabel: d.customer?.company ?? d.customer?.name ?? "Unassigned",
      ownerName: d.owner?.name ?? "Unassigned",
      isStale: now.getTime() - d.lastActivityAt.getTime() > staleThresholdMs,
      lastActivityAt: d.lastActivityAt,
    })),
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      description: a.description,
      actorName: a.actor?.name ?? "System",
      occurredAt: a.occurredAt,
    })),
  };
}

import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission, hasPermission } from "@/lib/permissions/guard";
import { SUPPORTED_CURRENCIES } from "@/lib/validation/organization";
import type { TenantContext } from "@/types";

export const updateOrgSettingsSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  currency: z.enum(SUPPORTED_CURRENCIES),
  timezone: z.string().trim().min(2).max(64),
});

export type UpdateOrgSettingsInput = z.infer<typeof updateOrgSettingsSchema>;

export async function getOrganizationSettings(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.ORG_READ);

  const canReadAudit = hasPermission(ctx, PERMISSIONS.AUDIT_READ);

  const [organization, auditLogs] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        currency: true,
        timezone: true,
        createdAt: true,
      },
    }),
    canReadAudit
      ? prisma.auditLog.findMany({
          where: { organizationId: ctx.organizationId },
          include: { actor: { select: { name: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 30,
        })
      : Promise.resolve([]),
  ]);

  return {
    organization,
    canReadAudit,
    auditLogs: auditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      resourceType: log.resourceType,
      actorLabel: log.actor?.name ?? log.actor?.email ?? "System",
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function updateOrganizationSettings(
  ctx: TenantContext,
  input: UpdateOrgSettingsInput
) {
  assertPermission(ctx, PERMISSIONS.ORG_UPDATE);

  const parsed = updateOrgSettingsSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.organization.update({
      where: { id: ctx.organizationId },
      data: {
        name: parsed.name,
        currency: parsed.currency,
        timezone: parsed.timezone,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "ORGANIZATION_UPDATED",
        resourceType: "Organization",
        resourceId: updated.id,
        metadata: {
          name: parsed.name,
          currency: parsed.currency,
          timezone: parsed.timezone,
        },
      },
    });

    return updated;
  });
}

import "server-only";
import { ActivityType, DealStatus, WorkflowEventType } from "@prisma/client";
import { dispatchWorkflowEvent } from "@/server/services/workflow-engine.service";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import {
  createDealSchema,
  moveDealStageSchema,
  type CreateDealInput,
  type MoveDealStageInput,
} from "@/lib/validation/deal";
import {
  CrmEntityError,
  listOrgMembersForSelect,
} from "@/server/services/customer.service";
import type { TenantContext } from "@/types";

export async function getPipelineBoardData(
  ctx: TenantContext,
  requestedPipelineId?: string
) {
  assertPermission(ctx, PERMISSIONS.DEALS_READ);

  const [organization, pipelines, customers, members] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { currency: true },
    }),
    prisma.pipeline.findMany({
      where: { organizationId: ctx.organizationId },
      include: {
        stages: {
          orderBy: { position: "asc" },
        },
        deals: {
          where: { deletedAt: null },
          include: {
            customer: { select: { id: true, name: true, company: true } },
            owner: { select: { id: true, name: true } },
          },
          orderBy: [{ updatedAt: "desc" }],
        },
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    prisma.customer.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    listOrgMembersForSelect(ctx.organizationId),
  ]);

  const activePipeline =
    pipelines.find((p) => p.id === requestedPipelineId) ?? pipelines[0] ?? null;

  if (!activePipeline) {
    return {
      currency: organization?.currency ?? "USD",
      pipelines: [],
      activePipeline: null,
      deals: [],
      customers,
      members,
    };
  }

  const deals = activePipeline.deals;

  const staleThresholdMs = 14 * 24 * 60 * 60 * 1000;
  const nowMs = Date.now();

  return {
    currency: organization?.currency ?? "USD",
    pipelines: pipelines.map((p) => ({
      id: p.id,
      name: p.name,
      isDefault: p.isDefault,
    })),
    activePipeline: {
      id: activePipeline.id,
      name: activePipeline.name,
      stages: activePipeline.stages.map((s) => ({
        id: s.id,
        name: s.name,
        position: s.position,
        defaultProbability: s.defaultProbability,
        color: s.color,
        isWon: s.isWon,
        isLost: s.isLost,
      })),
    },
    deals: deals.map((d) => ({
      id: d.id,
      title: d.title,
      value: Number(d.value),
      currency: d.currency,
      stageId: d.stageId,
      status: d.status,
      probability: d.probability,
      customerId: d.customer?.id ?? null,
      customerLabel: d.customer?.company ?? d.customer?.name ?? "No customer",
      ownerName: d.owner?.name ?? "Unassigned",
      expectedCloseDate: d.expectedCloseDate?.toISOString() ?? null,
      lastActivityAt: d.lastActivityAt.toISOString(),
      isStale:
        d.status === DealStatus.OPEN &&
        nowMs - d.lastActivityAt.getTime() > staleThresholdMs,
    })),
    customers,
    members,
  };
}

export async function getDealById(ctx: TenantContext, dealId: string) {
  assertPermission(ctx, PERMISSIONS.DEALS_READ);

  return prisma.deal.findFirst({
    where: {
      id: dealId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    include: {
      pipeline: {
        include: {
          stages: { orderBy: { position: "asc" } },
        },
      },
      stage: true,
      customer: { select: { id: true, name: true, company: true, email: true } },
      owner: { select: { id: true, name: true, email: true } },
      tasks: {
        where: { deletedAt: null },
        include: { assignee: { select: { name: true } } },
        orderBy: { dueDate: "asc" },
        take: 10,
      },
      notes: {
        where: { deletedAt: null },
        include: { author: { select: { name: true } } },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 10,
      },
      activities: {
        include: { actor: { select: { name: true } } },
        orderBy: { occurredAt: "desc" },
        take: 25,
      },
    },
  });
}

export async function createDeal(
  ctx: TenantContext,
  rawInput: CreateDealInput
) {
  assertPermission(ctx, PERMISSIONS.DEALS_CREATE);

  const data = createDealSchema.parse(rawInput);

  const [organization, stage] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { currency: true },
    }),
    prisma.pipelineStage.findFirst({
      where: {
        id: data.stageId,
        pipelineId: data.pipelineId,
        organizationId: ctx.organizationId,
      },
    }),
  ]);

  if (!stage) {
    throw new CrmEntityError(
      "NOT_FOUND",
      "Selected pipeline stage does not exist in this organization."
    );
  }

  if (data.customerId) {
    const customer = await prisma.customer.findFirst({
      where: {
        id: data.customerId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!customer) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Selected customer does not belong to this organization."
      );
    }
  }

  let ownerId: string | null = ctx.userId;
  if (data.ownerId) {
    const member = await prisma.membership.findFirst({
      where: {
        userId: data.ownerId,
        organizationId: ctx.organizationId,
        status: "ACTIVE",
      },
      select: { userId: true },
    });
    if (!member) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Selected owner does not belong to this organization."
      );
    }
    ownerId = member.userId;
  }

  const status: DealStatus = stage.isWon
    ? DealStatus.WON
    : stage.isLost
      ? DealStatus.LOST
      : DealStatus.OPEN;

  const expectedCloseDate = data.expectedCloseDate
    ? new Date(data.expectedCloseDate)
    : null;

  const deal = await prisma.$transaction(async (tx) => {
    const created = await tx.deal.create({
      data: {
        organizationId: ctx.organizationId,
        title: data.title,
        value: data.value,
        currency: organization?.currency ?? "USD",
        pipelineId: data.pipelineId,
        stageId: stage.id,
        customerId: data.customerId ?? null,
        ownerId,
        status,
        probability: data.probability ?? stage.defaultProbability,
        expectedCloseDate:
          expectedCloseDate && !Number.isNaN(expectedCloseDate.getTime())
            ? expectedCloseDate
            : null,
        closedAt: status !== DealStatus.OPEN ? new Date() : null,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.DEAL_CREATED,
        title: `Deal created: ${created.title} (${created.currency} ${Number(created.value).toLocaleString()})`,
        actorId: ctx.userId,
        customerId: created.customerId,
        dealId: created.id,
        metadata: { stageName: stage.name, value: Number(created.value) },
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "DEAL_CREATED",
        resourceType: "Deal",
        resourceId: created.id,
        metadata: { title: created.title, value: Number(created.value) },
      },
    });

    return created;
  });

  await dispatchWorkflowEvent(ctx.organizationId, WorkflowEventType.DEAL_CREATED, {
    deal: {
      id: deal.id,
      title: deal.title,
      value: Number(deal.value),
      status: deal.status,
      stageName: stage.name,
      customerId: deal.customerId,
      ownerId: deal.ownerId,
    },
  });

  return deal;
}

export async function moveDealToStage(
  ctx: TenantContext,
  rawInput: MoveDealStageInput
) {
  assertPermission(ctx, PERMISSIONS.DEALS_UPDATE);

  const input = moveDealStageSchema.parse(rawInput);

  const deal = await prisma.deal.findFirst({
    where: {
      id: input.dealId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    include: {
      stage: { select: { name: true } },
    },
  });

  if (!deal) {
    throw new CrmEntityError("NOT_FOUND", "Deal not found.");
  }

  const targetStage = await prisma.pipelineStage.findFirst({
    where: {
      id: input.stageId,
      pipelineId: deal.pipelineId,
      organizationId: ctx.organizationId,
    },
  });

  if (!targetStage) {
    throw new CrmEntityError(
      "NOT_FOUND",
      "Target stage does not belong to this deal's pipeline."
    );
  }

  const nextStatus: DealStatus = targetStage.isWon
    ? DealStatus.WON
    : targetStage.isLost
      ? DealStatus.LOST
      : DealStatus.OPEN;

  const activityType: ActivityType = targetStage.isWon
    ? ActivityType.DEAL_WON
    : targetStage.isLost
      ? ActivityType.DEAL_LOST
      : ActivityType.DEAL_STAGE_CHANGED;

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.deal.update({
      where: { id: deal.id },
      data: {
        stageId: targetStage.id,
        probability: targetStage.defaultProbability,
        status: nextStatus,
        closedAt: nextStatus !== DealStatus.OPEN ? now : null,
        lostReason: targetStage.isLost ? (input.lostReason ?? null) : null,
        lastActivityAt: now,
      },
    });

    if (deal.stageId !== targetStage.id) {
      await tx.activity.create({
        data: {
          organizationId: ctx.organizationId,
          type: activityType,
          title:
            activityType === ActivityType.DEAL_WON
              ? `Deal marked Closed Won: ${deal.title}`
              : activityType === ActivityType.DEAL_LOST
                ? `Deal marked Closed Lost: ${deal.title}`
                : `Stage moved: ${deal.stage.name} → ${targetStage.name}`,
          description: input.lostReason ?? null,
          actorId: ctx.userId,
          customerId: deal.customerId,
          dealId: deal.id,
          metadata: {
            fromStage: deal.stage.name,
            toStage: targetStage.name,
            status: nextStatus,
          },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: ctx.organizationId,
          actorId: ctx.userId,
          action: "DEAL_STAGE_CHANGED",
          resourceType: "Deal",
          resourceId: deal.id,
          metadata: {
            fromStage: deal.stage.name,
            toStage: targetStage.name,
            status: nextStatus,
          },
        },
      });
    }

    return next;
  });

  if (deal.stageId !== targetStage.id) {
    await dispatchWorkflowEvent(
      ctx.organizationId,
      WorkflowEventType.DEAL_STAGE_CHANGED,
      {
        deal: {
          id: updated.id,
          title: updated.title,
          value: Number(updated.value),
          status: updated.status,
          stageName: targetStage.name,
          customerId: updated.customerId,
          ownerId: updated.ownerId,
        },
      }
    );
  }

  return updated;
}

export async function deleteDeal(ctx: TenantContext, dealId: string) {
  assertPermission(ctx, PERMISSIONS.DEALS_DELETE);

  const deal = await prisma.deal.findFirst({
    where: {
      id: dealId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true, title: true },
  });

  if (!deal) {
    throw new CrmEntityError("NOT_FOUND", "Deal not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.deal.update({
      where: { id: deal.id },
      data: { deletedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "DEAL_DELETED",
        resourceType: "Deal",
        resourceId: deal.id,
        metadata: { title: deal.title },
      },
    });
  });
}

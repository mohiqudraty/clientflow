import "server-only";
import {
  ActivityType,
  DealStatus,
  LeadSource,
  LeadStatus,
  Prisma,
  WorkflowEventType,
} from "@prisma/client";
import { dispatchWorkflowEvent } from "@/server/services/workflow-engine.service";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import {
  convertLeadSchema,
  createLeadSchema,
  type ConvertLeadInput,
  type CreateLeadInput,
} from "@/lib/validation/crm";
import {
  CrmEntityError,
  listOrgMembersForSelect,
} from "@/server/services/customer.service";
import type { PaginatedResult, TenantContext } from "@/types";

async function resolveValidOrgOwner(
  organizationId: string,
  ownerId?: string
): Promise<string | null> {
  if (!ownerId) return null;
  const member = await prisma.membership.findFirst({
    where: { userId: ownerId, organizationId, status: "ACTIVE" },
    select: { userId: true },
  });
  if (!member) {
    throw new CrmEntityError(
      "FORBIDDEN",
      "Selected owner does not belong to this organization."
    );
  }
  return member.userId;
}

export async function listLeads(
  ctx: TenantContext,
  params: {
    search?: string;
    status?: string;
    source?: string;
    archived?: boolean;
    page?: number;
    pageSize?: number;
  }
) {
  assertPermission(ctx, PERMISSIONS.LEADS_READ);

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));
  const search = params.search?.trim();

  const where: Prisma.LeadWhereInput = {
    organizationId: ctx.organizationId,
    deletedAt: params.archived ? { not: null } : null,
  };

  if (
    params.status &&
    ["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED"].includes(
      params.status
    )
  ) {
    where.status = params.status as LeadStatus;
  }

  if (
    params.source &&
    [
      "WEBSITE",
      "REFERRAL",
      "COLD_OUTREACH",
      "SOCIAL",
      "EVENT",
      "PARTNER",
      "OTHER",
    ].includes(params.source)
  ) {
    where.source = params.source as LeadSource;
  }

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, rows, members] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    listOrgMembersForSelect(ctx.organizationId),
  ]);

  const result: PaginatedResult<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    company: string | null;
    jobTitle: string | null;
    source: LeadSource;
    status: LeadStatus;
    score: number;
    estimatedValue: number | null;
    ownerName: string;
    convertedCustomerId: string | null;
    createdAt: Date;
  }> = {
    items: rows.map((l) => ({
      id: l.id,
      firstName: l.firstName,
      lastName: l.lastName,
      email: l.email,
      company: l.company,
      jobTitle: l.jobTitle,
      source: l.source,
      status: l.status,
      score: l.score,
      estimatedValue: l.estimatedValue ? Number(l.estimatedValue) : null,
      ownerName: l.owner?.name ?? "Unassigned",
      convertedCustomerId: l.convertedCustomerId,
      createdAt: l.createdAt,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };

  return { ...result, members };
}

export async function getLeadById(ctx: TenantContext, leadId: string) {
  assertPermission(ctx, PERMISSIONS.LEADS_READ);

  const lead = await prisma.lead.findFirst({
    where: {
      id: leadId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      convertedCustomer: { select: { id: true, name: true, company: true } },
      activities: {
        include: { actor: { select: { name: true } } },
        orderBy: { occurredAt: "desc" },
        take: 20,
      },
      notes: {
        where: { deletedAt: null },
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      tasks: {
        where: { deletedAt: null },
        include: { assignee: { select: { name: true } } },
        orderBy: { dueDate: "asc" },
        take: 10,
      },
    },
  });

  return lead;
}

export async function createLead(
  ctx: TenantContext,
  rawInput: CreateLeadInput
) {
  assertPermission(ctx, PERMISSIONS.LEADS_CREATE);

  const data = createLeadSchema.parse(rawInput);
  const ownerId = await resolveValidOrgOwner(
    ctx.organizationId,
    data.ownerId ?? ctx.userId
  );

  const lead = await prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        organizationId: ctx.organizationId,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        company: data.company,
        jobTitle: data.jobTitle,
        source: data.source,
        status: data.status,
        score: data.score,
        estimatedValue: data.estimatedValue,
        ownerId,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.LEAD_CREATED,
        title: `New lead captured: ${created.firstName} ${created.lastName}${created.company ? ` (${created.company})` : ""}`,
        actorId: ctx.userId,
        leadId: created.id,
        metadata: { source: created.source, status: created.status },
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "LEAD_CREATED",
        resourceType: "Lead",
        resourceId: created.id,
        metadata: { email: created.email, source: created.source },
      },
    });

    return created;
  });

  await dispatchWorkflowEvent(ctx.organizationId, WorkflowEventType.LEAD_CREATED, {
    lead: {
      id: lead.id,
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      source: lead.source,
      status: lead.status,
      score: lead.score,
      estimatedValue: lead.estimatedValue ? Number(lead.estimatedValue) : null,
      ownerId: lead.ownerId,
    },
  });

  return lead;
}

export async function updateLeadStatus(
  ctx: TenantContext,
  leadId: string,
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "UNQUALIFIED"
) {
  assertPermission(ctx, PERMISSIONS.LEADS_UPDATE);

  const existing = await prisma.lead.findFirst({
    where: {
      id: leadId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true, status: true, firstName: true, lastName: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Lead not found.");
  }

  if (existing.status === LeadStatus.CONVERTED) {
    throw new CrmEntityError(
      "CONFLICT",
      "Converted leads cannot change status."
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.lead.update({
      where: { id: existing.id },
      data: { status },
    });

    if (existing.status !== status) {
      await tx.activity.create({
        data: {
          organizationId: ctx.organizationId,
          type: ActivityType.LEAD_STATUS_CHANGED,
          title: `Lead status changed from ${existing.status} to ${status}`,
          actorId: ctx.userId,
          leadId: existing.id,
          metadata: { from: existing.status, to: status },
        },
      });
    }

    return next;
  });

  if (existing.status !== status) {
    await dispatchWorkflowEvent(
      ctx.organizationId,
      WorkflowEventType.LEAD_STATUS_CHANGED,
      {
        lead: {
          id: updated.id,
          firstName: updated.firstName,
          lastName: updated.lastName,
          email: updated.email,
          source: updated.source,
          status: updated.status,
          score: updated.score,
          estimatedValue: updated.estimatedValue
            ? Number(updated.estimatedValue)
            : null,
          ownerId: updated.ownerId,
        },
      }
    );
  }

  return updated;
}

export async function deleteLead(ctx: TenantContext, leadId: string) {
  assertPermission(ctx, PERMISSIONS.LEADS_DELETE);

  const existing = await prisma.lead.findFirst({
    where: {
      id: leadId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true, email: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Lead not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "LEAD_DELETED",
        resourceType: "Lead",
        resourceId: existing.id,
        metadata: { email: existing.email },
      },
    });
  });
}

export async function restoreLead(ctx: TenantContext, leadId: string) {
  assertPermission(ctx, PERMISSIONS.LEADS_DELETE);

  const existing = await prisma.lead.findFirst({
    where: {
      id: leadId,
      organizationId: ctx.organizationId,
      deletedAt: { not: null },
    },
    select: { id: true, email: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Archived lead not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: existing.id },
      data: { deletedAt: null },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "LEAD_RESTORED",
        resourceType: "Lead",
        resourceId: existing.id,
        metadata: { email: existing.email },
      },
    });
  });
}

/**
 * Atomically converts a qualified Lead into a Customer and optionally opens
 * a Deal in the organization's default sales pipeline.
 */
export async function convertLead(
  ctx: TenantContext,
  rawInput: ConvertLeadInput
) {
  assertPermission(ctx, PERMISSIONS.LEADS_CONVERT);

  const input = convertLeadSchema.parse(rawInput);

  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: {
        id: input.leadId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
    });

    if (!lead) {
      throw new CrmEntityError("NOT_FOUND", "Lead not found.");
    }

    if (lead.status === LeadStatus.CONVERTED || lead.convertedCustomerId) {
      throw new CrmEntityError(
        "CONFLICT",
        "This lead has already been converted."
      );
    }

    const fullName = `${lead.firstName} ${lead.lastName}`.trim();

    const customer = await tx.customer.create({
      data: {
        organizationId: ctx.organizationId,
        name: fullName,
        email: lead.email,
        phone: lead.phone,
        company: lead.company,
        status: "ACTIVE",
        ownerId: lead.ownerId ?? ctx.userId,
        tags: [lead.source.toLowerCase()],
      },
    });

    let dealId: string | null = null;

    if (input.createDeal) {
      const org = await tx.organization.findUnique({
        where: { id: ctx.organizationId },
        select: { currency: true },
      });

      const defaultPipeline = await tx.pipeline.findFirst({
        where: { organizationId: ctx.organizationId },
        include: {
          stages: {
            where: { isWon: false, isLost: false },
            orderBy: { position: "asc" },
            take: 1,
          },
        },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      });

      const firstStage = defaultPipeline?.stages[0];
      if (defaultPipeline && firstStage) {
        const dealValue =
          input.dealValue ??
          (lead.estimatedValue ? Number(lead.estimatedValue) : 0);

        const deal = await tx.deal.create({
          data: {
            organizationId: ctx.organizationId,
            title:
              input.dealTitle ??
              `${lead.company ?? fullName} — New Opportunity`,
            value: dealValue,
            currency: org?.currency ?? "USD",
            pipelineId: defaultPipeline.id,
            stageId: firstStage.id,
            customerId: customer.id,
            ownerId: lead.ownerId ?? ctx.userId,
            status: DealStatus.OPEN,
            probability: firstStage.defaultProbability,
          },
        });
        dealId = deal.id;

        await tx.activity.create({
          data: {
            organizationId: ctx.organizationId,
            type: ActivityType.DEAL_CREATED,
            title: `Deal created from lead conversion: ${deal.title}`,
            actorId: ctx.userId,
            customerId: customer.id,
            leadId: lead.id,
            dealId: deal.id,
          },
        });
      }
    }

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: LeadStatus.CONVERTED,
        convertedCustomerId: customer.id,
        convertedAt: new Date(),
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.LEAD_CONVERTED,
        title: `Lead converted to customer: ${fullName}`,
        actorId: ctx.userId,
        customerId: customer.id,
        leadId: lead.id,
        dealId,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "LEAD_CONVERTED",
        resourceType: "Lead",
        resourceId: lead.id,
        metadata: { customerId: customer.id, dealId },
      },
    });

    return { customerId: customer.id, dealId };
  });
}

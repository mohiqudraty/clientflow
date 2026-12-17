import "server-only";
import {
  ActivityType,
  CustomerStatus,
  Prisma,
  WorkflowEventType,
} from "@prisma/client";
import { dispatchWorkflowEvent } from "@/server/services/workflow-engine.service";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import {
  createCustomerSchema,
  parseTags,
  updateCustomerSchema,
  type CreateCustomerInput,
} from "@/lib/validation/crm";
import type { PaginatedResult, TenantContext } from "@/types";

export class CrmEntityError extends Error {
  code: "NOT_FOUND" | "CONFLICT" | "FORBIDDEN";

  constructor(code: "NOT_FOUND" | "CONFLICT" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "CrmEntityError";
    this.code = code;
  }
}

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

export async function listOrgMembersForSelect(organizationId: string) {
  const memberships = await prisma.membership.findMany({
    where: { organizationId, status: "ACTIVE" },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { user: { name: "asc" } },
  });
  return memberships.map((m) => ({
    id: m.user.id,
    name: m.user.name,
    email: m.user.email,
  }));
}

export async function listCustomers(
  ctx: TenantContext,
  params: {
    search?: string;
    status?: string;
    archived?: boolean;
    page?: number;
    pageSize?: number;
  }
) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_READ);

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));
  const search = params.search?.trim();

  const where: Prisma.CustomerWhereInput = {
    organizationId: ctx.organizationId,
    deletedAt: params.archived ? { not: null } : null,
  };

  if (
    params.status &&
    ["ACTIVE", "VIP", "INACTIVE", "CHURNED"].includes(params.status)
  ) {
    where.status = params.status as CustomerStatus;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { company: { contains: search, mode: "insensitive" } },
      { industry: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, rows, members] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true } },
        _count: { select: { deals: { where: { deletedAt: null } } } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    listOrgMembersForSelect(ctx.organizationId),
  ]);

  const result: PaginatedResult<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    company: string | null;
    industry: string | null;
    status: CustomerStatus;
    tags: string[];
    ownerId: string | null;
    ownerName: string;
    dealCount: number;
    createdAt: Date;
  }> = {
    items: rows.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: c.company,
      industry: c.industry,
      status: c.status,
      tags: c.tags,
      ownerId: c.ownerId,
      ownerName: c.owner?.name ?? "Unassigned",
      dealCount: c._count.deals,
      createdAt: c.createdAt,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };

  return { ...result, members };
}

export async function getCustomerById(ctx: TenantContext, customerId: string) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_READ);

  const [customer, members] = await Promise.all([
    prisma.customer.findFirst({
      where: {
        id: customerId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        deals: {
          where: { deletedAt: null },
          include: { stage: { select: { name: true, color: true } } },
          orderBy: { createdAt: "desc" },
        },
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
          take: 20,
        },
      },
    }),
    listOrgMembersForSelect(ctx.organizationId),
  ]);

  if (!customer) {
    return null;
  }

  return { customer, members };
}

export async function createCustomer(
  ctx: TenantContext,
  rawInput: CreateCustomerInput
) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_CREATE);

  const data = createCustomerSchema.parse(rawInput);
  const ownerId = await resolveValidOrgOwner(
    ctx.organizationId,
    data.ownerId ?? ctx.userId
  );
  const tags = parseTags(data.tagsInput);

  const customer = await prisma.$transaction(async (tx) => {
    const created = await tx.customer.create({
      data: {
        organizationId: ctx.organizationId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        company: data.company,
        website: data.website,
        industry: data.industry,
        status: data.status,
        ownerId,
        tags,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.CUSTOMER_CREATED,
        title: `Customer created: ${created.company ? `${created.name} (${created.company})` : created.name}`,
        actorId: ctx.userId,
        customerId: created.id,
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "CUSTOMER_CREATED",
        resourceType: "Customer",
        resourceId: created.id,
        metadata: { name: created.name, company: created.company },
      },
    });

    return created;
  });

  await dispatchWorkflowEvent(
    ctx.organizationId,
    WorkflowEventType.CUSTOMER_CREATED,
    {
      customer: {
        id: customer.id,
        name: customer.name,
        status: customer.status,
        ownerId: customer.ownerId,
      },
    }
  );

  return customer;
}

export async function updateCustomer(
  ctx: TenantContext,
  customerId: string,
  rawInput: CreateCustomerInput
) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_UPDATE);

  const existing = await prisma.customer.findFirst({
    where: {
      id: customerId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Customer not found.");
  }

  const data = updateCustomerSchema.parse(rawInput);
  const ownerId =
    data.ownerId !== undefined
      ? await resolveValidOrgOwner(ctx.organizationId, data.ownerId)
      : undefined;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.customer.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        email: data.email ?? null,
        phone: data.phone ?? null,
        company: data.company ?? null,
        website: data.website ?? null,
        industry: data.industry ?? null,
        status: data.status,
        ...(ownerId !== undefined ? { ownerId } : {}),
        ...(data.tagsInput !== undefined ? { tags: parseTags(data.tagsInput) } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "CUSTOMER_UPDATED",
        resourceType: "Customer",
        resourceId: updated.id,
      },
    });

    return updated;
  });
}

export async function deleteCustomer(ctx: TenantContext, customerId: string) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_DELETE);

  const existing = await prisma.customer.findFirst({
    where: {
      id: customerId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
    select: { id: true, name: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Customer not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "CUSTOMER_DELETED",
        resourceType: "Customer",
        resourceId: existing.id,
        metadata: { name: existing.name },
      },
    });
  });
}

export async function restoreCustomer(ctx: TenantContext, customerId: string) {
  assertPermission(ctx, PERMISSIONS.CUSTOMERS_DELETE);

  const existing = await prisma.customer.findFirst({
    where: {
      id: customerId,
      organizationId: ctx.organizationId,
      deletedAt: { not: null },
    },
    select: { id: true, name: true },
  });

  if (!existing) {
    throw new CrmEntityError("NOT_FOUND", "Archived customer not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: existing.id },
      data: { deletedAt: null },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "CUSTOMER_RESTORED",
        resourceType: "Customer",
        resourceId: existing.id,
        metadata: { name: existing.name },
      },
    });
  });
}

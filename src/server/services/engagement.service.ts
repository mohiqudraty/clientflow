import "server-only";
import { ActivityType, Prisma, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import {
  createNoteSchema,
  createTaskSchema,
  logActivitySchema,
  updateTaskStatusSchema,
  type CreateNoteInput,
  type CreateTaskInput,
  type LogActivityInput,
  type UpdateTaskStatusInput,
} from "@/lib/validation/engagement";
import {
  CrmEntityError,
  listOrgMembersForSelect,
} from "@/server/services/customer.service";
import type { TenantContext } from "@/types";

async function verifyEntityLinks(
  organizationId: string,
  links: {
    assigneeId?: string;
    customerId?: string;
    leadId?: string;
    dealId?: string;
  }
) {
  if (links.assigneeId) {
    const member = await prisma.membership.findFirst({
      where: { userId: links.assigneeId, organizationId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!member) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Assignee does not belong to this organization."
      );
    }
  }

  if (links.customerId) {
    const customer = await prisma.customer.findFirst({
      where: { id: links.customerId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Linked customer does not belong to this organization."
      );
    }
  }

  if (links.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: links.leadId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!lead) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Linked lead does not belong to this organization."
      );
    }
  }

  if (links.dealId) {
    const deal = await prisma.deal.findFirst({
      where: { id: links.dealId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!deal) {
      throw new CrmEntityError(
        "FORBIDDEN",
        "Linked deal does not belong to this organization."
      );
    }
  }
}

export async function listTasks(
  ctx: TenantContext,
  params: { filter?: string }
) {
  assertPermission(ctx, PERMISSIONS.TASKS_READ);

  const now = new Date();
  const where: Prisma.TaskWhereInput = {
    organizationId: ctx.organizationId,
    deletedAt: null,
  };

  if (params.filter === "mine") {
    where.assigneeId = ctx.userId;
    where.status = { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] };
  } else if (params.filter === "overdue") {
    where.status = { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] };
    where.dueDate = { lt: now };
  } else if (params.filter === "completed") {
    where.status = TaskStatus.DONE;
  }

  const [tasks, members, customers, deals] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true, company: true } },
        deal: { select: { id: true, title: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 100,
    }),
    listOrgMembersForSelect(ctx.organizationId),
    prisma.customer.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.deal.findMany({
      where: {
        organizationId: ctx.organizationId,
        deletedAt: null,
        status: "OPEN",
      },
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);

  return {
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate?.toISOString() ?? null,
      isOverdue:
        Boolean(t.dueDate && t.dueDate < now) &&
        (t.status === TaskStatus.TODO || t.status === TaskStatus.IN_PROGRESS),
      assigneeName: t.assignee?.name ?? "Unassigned",
      customerId: t.customer?.id ?? null,
      customerLabel: t.customer?.company ?? t.customer?.name ?? null,
      dealId: t.deal?.id ?? null,
      dealTitle: t.deal?.title ?? null,
      leadId: t.lead?.id ?? null,
      leadLabel: t.lead ? `${t.lead.firstName} ${t.lead.lastName}` : null,
    })),
    members,
    customers,
    deals,
  };
}

export async function createTask(
  ctx: TenantContext,
  rawInput: CreateTaskInput
) {
  assertPermission(ctx, PERMISSIONS.TASKS_WRITE);

  const data = createTaskSchema.parse(rawInput);
  const assigneeId = data.assigneeId ?? ctx.userId;

  await verifyEntityLinks(ctx.organizationId, {
    assigneeId,
    customerId: data.customerId,
    leadId: data.leadId,
    dealId: data.dealId,
  });

  const dueDate = data.dueDate ? new Date(data.dueDate) : null;

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        organizationId: ctx.organizationId,
        title: data.title,
        description: data.description,
        priority: data.priority,
        dueDate: dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
        assigneeId,
        creatorId: ctx.userId,
        customerId: data.customerId ?? null,
        leadId: data.leadId ?? null,
        dealId: data.dealId ?? null,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.TASK_CREATED,
        title: `Task created: ${task.title}`,
        actorId: ctx.userId,
        customerId: task.customerId,
        leadId: task.leadId,
        dealId: task.dealId,
      },
    });

    if (task.dealId) {
      await tx.deal.update({
        where: { id: task.dealId },
        data: { lastActivityAt: new Date() },
      });
    }

    if (assigneeId && assigneeId !== ctx.userId) {
      await tx.notification.create({
        data: {
          organizationId: ctx.organizationId,
          userId: assigneeId,
          type: "TASK_ASSIGNED",
          title: "New task assigned to you",
          body: task.title,
          linkUrl: `/w/${ctx.organizationSlug}/tasks`,
        },
      });
    }

    return task;
  });
}

export async function updateTaskStatus(
  ctx: TenantContext,
  rawInput: UpdateTaskStatusInput
) {
  assertPermission(ctx, PERMISSIONS.TASKS_WRITE);

  const input = updateTaskStatusSchema.parse(rawInput);

  const task = await prisma.task.findFirst({
    where: {
      id: input.taskId,
      organizationId: ctx.organizationId,
      deletedAt: null,
    },
  });

  if (!task) {
    throw new CrmEntityError("NOT_FOUND", "Task not found.");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        status: input.status,
        completedAt: input.status === TaskStatus.DONE ? new Date() : null,
      },
    });

    if (input.status === TaskStatus.DONE && task.status !== TaskStatus.DONE) {
      await tx.activity.create({
        data: {
          organizationId: ctx.organizationId,
          type: ActivityType.TASK_COMPLETED,
          title: `Task completed: ${task.title}`,
          actorId: ctx.userId,
          customerId: task.customerId,
          leadId: task.leadId,
          dealId: task.dealId,
        },
      });
    }

    if (task.dealId) {
      await tx.deal.update({
        where: { id: task.dealId },
        data: { lastActivityAt: new Date() },
      });
    }

    return updated;
  });
}

export async function deleteTask(ctx: TenantContext, taskId: string) {
  assertPermission(ctx, PERMISSIONS.TASKS_WRITE);

  const task = await prisma.task.findFirst({
    where: { id: taskId, organizationId: ctx.organizationId, deletedAt: null },
    select: { id: true },
  });

  if (!task) {
    throw new CrmEntityError("NOT_FOUND", "Task not found.");
  }

  await prisma.task.update({
    where: { id: task.id },
    data: { deletedAt: new Date() },
  });
}

export async function createNote(
  ctx: TenantContext,
  rawInput: CreateNoteInput
) {
  assertPermission(ctx, PERMISSIONS.ACTIVITIES_WRITE);

  const data = createNoteSchema.parse(rawInput);

  await verifyEntityLinks(ctx.organizationId, {
    customerId: data.customerId,
    leadId: data.leadId,
    dealId: data.dealId,
  });

  return prisma.$transaction(async (tx) => {
    const note = await tx.note.create({
      data: {
        organizationId: ctx.organizationId,
        content: data.content,
        isPinned: Boolean(data.isPinned),
        authorId: ctx.userId,
        customerId: data.customerId ?? null,
        leadId: data.leadId ?? null,
        dealId: data.dealId ?? null,
      },
    });

    await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: ActivityType.NOTE_ADDED,
        title: "Added a note",
        description:
          data.content.length > 160
            ? `${data.content.slice(0, 157)}...`
            : data.content,
        actorId: ctx.userId,
        customerId: note.customerId,
        leadId: note.leadId,
        dealId: note.dealId,
      },
    });

    if (note.dealId) {
      await tx.deal.update({
        where: { id: note.dealId },
        data: { lastActivityAt: new Date() },
      });
    }

    return note;
  });
}

export async function logManualActivity(
  ctx: TenantContext,
  rawInput: LogActivityInput
) {
  assertPermission(ctx, PERMISSIONS.ACTIVITIES_WRITE);

  const data = logActivitySchema.parse(rawInput);

  await verifyEntityLinks(ctx.organizationId, {
    customerId: data.customerId,
    leadId: data.leadId,
    dealId: data.dealId,
  });

  return prisma.$transaction(async (tx) => {
    const activity = await tx.activity.create({
      data: {
        organizationId: ctx.organizationId,
        type: data.type as ActivityType,
        title: data.title,
        description: data.description,
        actorId: ctx.userId,
        customerId: data.customerId ?? null,
        leadId: data.leadId ?? null,
        dealId: data.dealId ?? null,
      },
    });

    if (activity.dealId) {
      await tx.deal.update({
        where: { id: activity.dealId },
        data: { lastActivityAt: new Date() },
      });
    }

    return activity;
  });
}

export async function listOrganizationActivities(
  ctx: TenantContext,
  params: { type?: string }
) {
  assertPermission(ctx, PERMISSIONS.ACTIVITIES_READ);

  const where: Prisma.ActivityWhereInput = {
    organizationId: ctx.organizationId,
  };

  if (params.type && Object.values(ActivityType).includes(params.type as ActivityType)) {
    where.type = params.type as ActivityType;
  }

  const [activities, customers, deals] = await Promise.all([
    prisma.activity.findMany({
      where,
      include: {
        actor: { select: { name: true } },
        customer: { select: { id: true, name: true, company: true } },
        deal: { select: { id: true, title: true } },
        lead: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 60,
    }),
    prisma.customer.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.deal.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);

  return {
    activities: activities.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      description: a.description,
      actorName: a.actor?.name ?? "System",
      occurredAt: a.occurredAt.toISOString(),
      customerId: a.customer?.id ?? null,
      customerLabel: a.customer?.company ?? a.customer?.name ?? null,
      dealId: a.deal?.id ?? null,
      dealTitle: a.deal?.title ?? null,
      leadId: a.lead?.id ?? null,
      leadLabel: a.lead ? `${a.lead.firstName} ${a.lead.lastName}` : null,
    })),
    customers,
    deals,
  };
}

export async function listUserNotifications(
  organizationId: string,
  userId: string
) {
  const notifications = await prisma.notification.findMany({
    where: { organizationId, userId },
    orderBy: { createdAt: "desc" },
    take: 15,
  });

  return notifications.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    linkUrl: n.linkUrl,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  }));
}

export async function markNotificationsRead(
  ctx: TenantContext,
  notificationId?: string
) {
  await prisma.notification.updateMany({
    where: {
      organizationId: ctx.organizationId,
      userId: ctx.userId,
      readAt: null,
      ...(notificationId ? { id: notificationId } : {}),
    },
    data: { readAt: new Date() },
  });
}

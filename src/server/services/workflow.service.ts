import "server-only";
import { Prisma, WorkflowEventType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import {
  createWorkflowSchema,
  type CreateWorkflowInput,
} from "@/lib/validation/workflow";
import { listOrgMembersForSelect } from "@/server/services/customer.service";
import { runWorkflowExecution } from "@/server/services/workflow-engine.service";
import type { TenantContext } from "@/types";

export class WorkflowBusinessError extends Error {
  code: "NOT_FOUND" | "PLAN_LIMIT_REACHED" | "CONFLICT";

  constructor(
    code: "NOT_FOUND" | "PLAN_LIMIT_REACHED" | "CONFLICT",
    message: string
  ) {
    super(message);
    this.name = "WorkflowBusinessError";
    this.code = code;
  }
}

export async function listWorkflowsOverview(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.WORKFLOWS_READ);

  const [workflows, executions, subscription, members] = await Promise.all([
    prisma.workflow.findMany({
      where: { organizationId: ctx.organizationId },
      include: {
        triggers: { select: { eventType: true } },
        _count: { select: { executions: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.workflowExecution.findMany({
      where: { organizationId: ctx.organizationId },
      include: { workflow: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.subscription.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { plan: true, workflowLimit: true },
    }),
    listOrgMembersForSelect(ctx.organizationId),
  ]);

  return {
    plan: subscription?.plan ?? "FREE",
    workflowLimit: subscription?.workflowLimit ?? 3,
    workflows: workflows.map((wf) => ({
      id: wf.id,
      name: wf.name,
      description: wf.description,
      isActive: wf.isActive,
      eventType: wf.triggers[0]?.eventType ?? "LEAD_CREATED",
      conditions: wf.conditions as {
        operator: "AND" | "OR";
        rules: { field: string; operator: string; value: unknown }[];
      },
      actions: wf.actions as { type: string; config: Record<string, unknown> }[],
      executionCount: wf._count.executions,
      createdAt: wf.createdAt.toISOString(),
    })),
    executions: executions.map((ex) => ({
      id: ex.id,
      workflowName: ex.workflow.name,
      triggerEvent: ex.triggerEvent,
      status: ex.status,
      attemptCount: ex.attemptCount,
      maxAttempts: ex.maxAttempts,
      errorMessage: ex.errorMessage,
      stepResults: (ex.stepResults as { actionType: string; status: string; detail: string }[]) ?? [],
      createdAt: ex.createdAt.toISOString(),
    })),
    members,
  };
}

export async function createWorkflow(
  ctx: TenantContext,
  rawInput: CreateWorkflowInput
) {
  assertPermission(ctx, PERMISSIONS.WORKFLOWS_WRITE);

  const data = createWorkflowSchema.parse(rawInput);

  const [subscription, currentCount] = await Promise.all([
    prisma.subscription.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { plan: true, workflowLimit: true },
    }),
    prisma.workflow.count({
      where: { organizationId: ctx.organizationId },
    }),
  ]);

  const limit = subscription?.workflowLimit ?? 3;
  if (currentCount >= limit) {
    throw new WorkflowBusinessError(
      "PLAN_LIMIT_REACHED",
      `Workflow limit reached (${limit} workflows on ${subscription?.plan ?? "FREE"} plan). Upgrade to add more automations.`
    );
  }

  return prisma.$transaction(async (tx) => {
    const workflow = await tx.workflow.create({
      data: {
        organizationId: ctx.organizationId,
        name: data.name,
        description: data.description || null,
        isActive: data.isActive,
        conditions: data.conditions as unknown as Prisma.InputJsonValue,
        actions: data.actions as unknown as Prisma.InputJsonValue,
        createdById: ctx.userId,
        triggers: {
          create: {
            organizationId: ctx.organizationId,
            eventType: data.eventType as WorkflowEventType,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "WORKFLOW_CREATED",
        resourceType: "Workflow",
        resourceId: workflow.id,
        metadata: { name: workflow.name, eventType: data.eventType },
      },
    });

    return workflow;
  });
}

export async function toggleWorkflow(
  ctx: TenantContext,
  workflowId: string,
  isActive: boolean
) {
  assertPermission(ctx, PERMISSIONS.WORKFLOWS_WRITE);

  const existing = await prisma.workflow.findFirst({
    where: { id: workflowId, organizationId: ctx.organizationId },
    select: { id: true },
  });

  if (!existing) {
    throw new WorkflowBusinessError("NOT_FOUND", "Workflow not found.");
  }

  await prisma.workflow.update({
    where: { id: existing.id },
    data: { isActive },
  });
}

export async function deleteWorkflow(ctx: TenantContext, workflowId: string) {
  assertPermission(ctx, PERMISSIONS.WORKFLOWS_DELETE);

  const existing = await prisma.workflow.findFirst({
    where: { id: workflowId, organizationId: ctx.organizationId },
    select: { id: true, name: true },
  });

  if (!existing) {
    throw new WorkflowBusinessError("NOT_FOUND", "Workflow not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.workflow.delete({ where: { id: existing.id } });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "WORKFLOW_DELETED",
        resourceType: "Workflow",
        resourceId: existing.id,
        metadata: { name: existing.name },
      },
    });
  });
}

export async function retryExecution(ctx: TenantContext, executionId: string) {
  assertPermission(ctx, PERMISSIONS.WORKFLOWS_WRITE);

  const execution = await prisma.workflowExecution.findFirst({
    where: { id: executionId, organizationId: ctx.organizationId },
    select: { id: true },
  });

  if (!execution) {
    throw new WorkflowBusinessError("NOT_FOUND", "Execution record not found.");
  }

  await runWorkflowExecution(execution.id);
}

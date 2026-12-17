import "server-only";
import {
  ActivityType,
  Prisma,
  TaskPriority,
  WorkflowEventType,
  WorkflowExecutionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendEmail } from "@/lib/email";
import {
  conditionGroupSchema,
  workflowActionSchema,
  type WorkflowActionConfig,
} from "@/lib/validation/workflow";
import { evaluateConditionGroup } from "@/lib/workflows/evaluator";

export interface WorkflowEventPayload extends Record<string, unknown> {
  lead?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    source?: string;
    status?: string;
    score?: number;
    estimatedValue?: number | null;
    ownerId?: string | null;
  };
  deal?: {
    id: string;
    title?: string;
    value?: number;
    status?: string;
    stageName?: string;
    customerId?: string | null;
    ownerId?: string | null;
  };
  customer?: {
    id: string;
    name?: string;
    status?: string;
    ownerId?: string | null;
  };
}

interface StepResult {
  actionType: string;
  status: "SUCCESS" | "FAILED";
  detail: string;
}

async function verifyOrgUser(organizationId: string, userId: string) {
  const member = await prisma.membership.findFirst({
    where: { organizationId, userId, status: "ACTIVE" },
    select: { userId: true },
  });
  return Boolean(member);
}

async function executeAction(
  organizationId: string,
  action: WorkflowActionConfig,
  payload: WorkflowEventPayload
): Promise<StepResult> {
  const leadId = payload.lead?.id;
  const dealId = payload.deal?.id;
  const customerId = payload.customer?.id ?? payload.deal?.customerId ?? undefined;

  switch (action.type) {
    case "ASSIGN_OWNER": {
      const valid = await verifyOrgUser(organizationId, action.config.userId);
      if (!valid) {
        throw new Error("Configured owner is not an active organization member.");
      }

      if (leadId) {
        await prisma.lead.updateMany({
          where: { id: leadId, organizationId },
          data: { ownerId: action.config.userId },
        });
        return {
          actionType: action.type,
          status: "SUCCESS",
          detail: `Assigned lead to user ${action.config.userId}`,
        };
      }

      if (dealId) {
        await prisma.deal.updateMany({
          where: { id: dealId, organizationId },
          data: { ownerId: action.config.userId },
        });
        return {
          actionType: action.type,
          status: "SUCCESS",
          detail: `Assigned deal to user ${action.config.userId}`,
        };
      }

      if (customerId) {
        await prisma.customer.updateMany({
          where: { id: customerId, organizationId },
          data: { ownerId: action.config.userId },
        });
        return {
          actionType: action.type,
          status: "SUCCESS",
          detail: `Assigned customer to user ${action.config.userId}`,
        };
      }

      return {
        actionType: action.type,
        status: "SUCCESS",
        detail: "No assignable entity present in event payload",
      };
    }

    case "CREATE_TASK": {
      const assigneeId = action.config.assigneeId;
      if (assigneeId) {
        const valid = await verifyOrgUser(organizationId, assigneeId);
        if (!valid) {
          throw new Error("Task assignee is not an active organization member.");
        }
      }

      const dueDate = new Date(
        Date.now() + action.config.dueInHours * 60 * 60 * 1000
      );

      const task = await prisma.task.create({
        data: {
          organizationId,
          title: action.config.title,
          priority: action.config.priority as TaskPriority,
          dueDate,
          assigneeId: assigneeId ?? null,
          leadId: leadId ?? null,
          dealId: dealId ?? null,
          customerId: customerId ?? null,
        },
      });

      return {
        actionType: action.type,
        status: "SUCCESS",
        detail: `Created task "${task.title}"`,
      };
    }

    case "SEND_NOTIFICATION": {
      const valid = await verifyOrgUser(organizationId, action.config.userId);
      if (!valid) {
        throw new Error(
          "Notification recipient is not an active organization member."
        );
      }

      await prisma.notification.create({
        data: {
          organizationId,
          userId: action.config.userId,
          type: "WORKFLOW_NOTIFICATION",
          title: action.config.title,
          body: action.config.body,
        },
      });

      return {
        actionType: action.type,
        status: "SUCCESS",
        detail: `Sent in-app notification "${action.config.title}"`,
      };
    }

    case "SEND_EMAIL": {
      const result = await sendEmail({
        to: action.config.to,
        subject: action.config.subject,
        text: action.config.body,
        html: `<p>${action.config.body.replace(/\n/g, "<br/>")}</p>`,
      });

      if (result.error) {
        throw new Error(result.error);
      }

      return {
        actionType: action.type,
        status: "SUCCESS",
        detail: result.delivered
          ? `Email sent to ${action.config.to}`
          : `Email queued (${result.provider}) for ${action.config.to}`,
      };
    }

    case "ADD_NOTE": {
      await prisma.note.create({
        data: {
          organizationId,
          content: action.config.content,
          leadId: leadId ?? null,
          dealId: dealId ?? null,
          customerId: customerId ?? null,
        },
      });

      return {
        actionType: action.type,
        status: "SUCCESS",
        detail: "Added automated note",
      };
    }
  }
}

export async function runWorkflowExecution(executionId: string) {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: { workflow: true },
  });

  if (!execution) return null;

  const attempt = execution.attemptCount + 1;
  const startedAt = new Date();

  await prisma.workflowExecution.update({
    where: { id: execution.id },
    data: {
      status: WorkflowExecutionStatus.RUNNING,
      attemptCount: attempt,
      startedAt,
      errorMessage: null,
    },
  });

  const payload = (execution.payload ?? {}) as WorkflowEventPayload;
  const actionsParsed = workflowActionSchema.array().safeParse(execution.workflow.actions);
  const stepResults: StepResult[] = [];

  try {
    if (!actionsParsed.success) {
      throw new Error("Workflow contains invalid action definitions.");
    }

    for (const action of actionsParsed.data) {
      const result = await executeAction(
        execution.organizationId,
        action,
        payload
      );
      stepResults.push(result);
    }

    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: WorkflowExecutionStatus.SUCCESS,
        stepResults: stepResults as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
        nextRetryAt: null,
      },
    });

    await prisma.activity.create({
      data: {
        organizationId: execution.organizationId,
        type: ActivityType.WORKFLOW_ACTION,
        title: `Workflow ran: ${execution.workflow.name}`,
        description: stepResults.map((s) => s.detail).join(" · "),
        leadId: payload.lead?.id ?? null,
        dealId: payload.deal?.id ?? null,
        customerId: payload.customer?.id ?? payload.deal?.customerId ?? null,
      },
    });

    return { ok: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown workflow execution error";
    const canRetry = attempt < execution.maxAttempts;
    const backoffMs = Math.pow(2, attempt) * 60 * 1000;

    stepResults.push({
      actionType: "ERROR",
      status: "FAILED",
      detail: message,
    });

    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: canRetry
          ? WorkflowExecutionStatus.RETRYING
          : WorkflowExecutionStatus.FAILED,
        stepResults: stepResults as unknown as Prisma.InputJsonValue,
        errorMessage: message,
        completedAt: canRetry ? null : new Date(),
        nextRetryAt: canRetry ? new Date(Date.now() + backoffMs) : null,
      },
    });

    return { ok: false, error: message };
  }
}

/**
 * Dispatches a CRM domain event to all active workflows for the organization.
 * Never throws into caller business transactions; failures are persisted in
 * WorkflowExecution logs for inspection and retry.
 */
export async function dispatchWorkflowEvent(
  organizationId: string,
  eventType: WorkflowEventType,
  payload: WorkflowEventPayload
): Promise<void> {
  try {
    const workflows = await prisma.workflow.findMany({
      where: {
        organizationId,
        isActive: true,
        triggers: { some: { eventType } },
      },
    });

    for (const wf of workflows) {
      const parsedConditions = conditionGroupSchema.safeParse(wf.conditions);
      if (!parsedConditions.success) continue;

      const matched = evaluateConditionGroup(parsedConditions.data, payload);
      if (!matched) continue;

      const execution = await prisma.workflowExecution.create({
        data: {
          organizationId,
          workflowId: wf.id,
          triggerEvent: eventType,
          payload: payload as Prisma.InputJsonValue,
          status: WorkflowExecutionStatus.PENDING,
        },
      });

      await runWorkflowExecution(execution.id);
    }
  } catch (error) {
    console.error("[WorkflowEngine] Dispatch error:", error);
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { UnauthorizedError } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import {
  ForbiddenError,
  requireTenantAction,
  TenantNotFoundError,
} from "@/lib/permissions/guard";
import {
  createWorkflowSchema,
  type CreateWorkflowInput,
} from "@/lib/validation/workflow";
import {
  createWorkflow,
  deleteWorkflow,
  retryExecution,
  toggleWorkflow,
  WorkflowBusinessError,
} from "@/server/services/workflow.service";
import type { ActionResult } from "@/types";

function mapError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return { ok: false, code: "UNAUTHORIZED", message: error.message };
  }
  if (error instanceof ForbiddenError) {
    return { ok: false, code: "FORBIDDEN", message: error.message };
  }
  if (error instanceof TenantNotFoundError) {
    return { ok: false, code: "NOT_FOUND", message: error.message };
  }
  if (error instanceof WorkflowBusinessError) {
    return { ok: false, code: error.code, message: error.message };
  }
  throw error;
}

export async function createWorkflowAction(
  orgSlug: string,
  input: CreateWorkflowInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createWorkflowSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check workflow name, conditions, and actions.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.WORKFLOWS_WRITE);
    const wf = await createWorkflow(ctx, input);
    revalidatePath(`/w/${orgSlug}/workflows`);
    return { ok: true, data: { id: wf.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function toggleWorkflowAction(
  orgSlug: string,
  workflowId: string,
  isActive: boolean
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.WORKFLOWS_WRITE);
    await toggleWorkflow(ctx, workflowId, isActive);
    revalidatePath(`/w/${orgSlug}/workflows`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteWorkflowAction(
  orgSlug: string,
  workflowId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.WORKFLOWS_DELETE);
    await deleteWorkflow(ctx, workflowId);
    revalidatePath(`/w/${orgSlug}/workflows`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function retryExecutionAction(
  orgSlug: string,
  executionId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.WORKFLOWS_WRITE);
    await retryExecution(ctx, executionId);
    revalidatePath(`/w/${orgSlug}/workflows`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

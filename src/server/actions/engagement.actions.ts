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
  createNoteSchema,
  createTaskSchema,
  logActivitySchema,
  updateTaskStatusSchema,
  type CreateNoteInput,
  type CreateTaskInput,
  type LogActivityInput,
  type UpdateTaskStatusInput,
} from "@/lib/validation/engagement";
import { CrmEntityError } from "@/server/services/customer.service";
import {
  createNote,
  createTask,
  deleteTask,
  logManualActivity,
  markNotificationsRead,
  updateTaskStatus,
} from "@/server/services/engagement.service";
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
  if (error instanceof CrmEntityError) {
    return { ok: false, code: error.code, message: error.message };
  }
  throw error;
}

function revalidateEngagementPaths(
  orgSlug: string,
  links?: { customerId?: string; dealId?: string; leadId?: string }
) {
  revalidatePath(`/w/${orgSlug}`);
  revalidatePath(`/w/${orgSlug}/tasks`);
  revalidatePath(`/w/${orgSlug}/activities`);
  if (links?.customerId) {
    revalidatePath(`/w/${orgSlug}/customers/${links.customerId}`);
  }
  if (links?.dealId) {
    revalidatePath(`/w/${orgSlug}/deals/${links.dealId}`);
    revalidatePath(`/w/${orgSlug}/pipeline`);
  }
  if (links?.leadId) {
    revalidatePath(`/w/${orgSlug}/leads/${links.leadId}`);
  }
}

export async function createTaskAction(
  orgSlug: string,
  input: CreateTaskInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the task details.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TASKS_WRITE);
    const task = await createTask(ctx, input);
    revalidateEngagementPaths(orgSlug, {
      customerId: parsed.data.customerId,
      dealId: parsed.data.dealId,
      leadId: parsed.data.leadId,
    });
    return { ok: true, data: { id: task.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function updateTaskStatusAction(
  orgSlug: string,
  input: UpdateTaskStatusInput
): Promise<ActionResult> {
  const parsed = updateTaskStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid task status.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TASKS_WRITE);
    await updateTaskStatus(ctx, input);
    revalidateEngagementPaths(orgSlug);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteTaskAction(
  orgSlug: string,
  taskId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TASKS_WRITE);
    await deleteTask(ctx, taskId);
    revalidateEngagementPaths(orgSlug);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function createNoteAction(
  orgSlug: string,
  input: CreateNoteInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Note content cannot be empty.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.ACTIVITIES_WRITE);
    const note = await createNote(ctx, input);
    revalidateEngagementPaths(orgSlug, {
      customerId: parsed.data.customerId,
      dealId: parsed.data.dealId,
      leadId: parsed.data.leadId,
    });
    return { ok: true, data: { id: note.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function logActivityAction(
  orgSlug: string,
  input: LogActivityInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = logActivitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please enter an activity summary.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.ACTIVITIES_WRITE);
    const activity = await logManualActivity(ctx, input);
    revalidateEngagementPaths(orgSlug, {
      customerId: parsed.data.customerId,
      dealId: parsed.data.dealId,
      leadId: parsed.data.leadId,
    });
    return { ok: true, data: { id: activity.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function markAllNotificationsReadAction(
  orgSlug: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug);
    await markNotificationsRead(ctx);
    revalidatePath(`/w/${orgSlug}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

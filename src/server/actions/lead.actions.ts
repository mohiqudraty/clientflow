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
  convertLeadSchema,
  createLeadSchema,
  updateLeadStatusSchema,
  type ConvertLeadInput,
  type CreateLeadInput,
} from "@/lib/validation/crm";
import { CrmEntityError } from "@/server/services/customer.service";
import {
  convertLead,
  createLead,
  deleteLead,
  restoreLead,
  updateLeadStatus,
} from "@/server/services/lead.service";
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

export async function createLeadAction(
  orgSlug: string,
  input: CreateLeadInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createLeadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the lead fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.LEADS_CREATE);
    const lead = await createLead(ctx, input);
    revalidatePath(`/w/${orgSlug}/leads`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: { id: lead.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function updateLeadStatusAction(
  orgSlug: string,
  input: { leadId: string; status: "NEW" | "CONTACTED" | "QUALIFIED" | "UNQUALIFIED" }
): Promise<ActionResult> {
  const parsed = updateLeadStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid status value.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.LEADS_UPDATE);
    await updateLeadStatus(ctx, parsed.data.leadId, parsed.data.status);
    revalidatePath(`/w/${orgSlug}/leads`);
    revalidatePath(`/w/${orgSlug}/leads/${parsed.data.leadId}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteLeadAction(
  orgSlug: string,
  leadId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.LEADS_DELETE);
    await deleteLead(ctx, leadId);
    revalidatePath(`/w/${orgSlug}/leads`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function restoreLeadAction(
  orgSlug: string,
  leadId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.LEADS_DELETE);
    await restoreLead(ctx, leadId);
    revalidatePath(`/w/${orgSlug}/leads`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function convertLeadAction(
  orgSlug: string,
  input: ConvertLeadInput
): Promise<ActionResult<{ customerId: string; dealId: string | null }>> {
  const parsed = convertLeadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the conversion details.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.LEADS_CONVERT);
    const result = await convertLead(ctx, input);
    revalidatePath(`/w/${orgSlug}/leads`);
    revalidatePath(`/w/${orgSlug}/leads/${input.leadId}`);
    revalidatePath(`/w/${orgSlug}/customers`);
    revalidatePath(`/w/${orgSlug}/pipeline`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: result };
  } catch (error) {
    return mapError(error);
  }
}

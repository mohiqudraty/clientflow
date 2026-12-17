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
  createDealSchema,
  moveDealStageSchema,
  type CreateDealInput,
  type MoveDealStageInput,
} from "@/lib/validation/deal";
import { CrmEntityError } from "@/server/services/customer.service";
import {
  createDeal,
  deleteDeal,
  moveDealToStage,
} from "@/server/services/deal.service";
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

export async function createDealAction(
  orgSlug: string,
  input: CreateDealInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createDealSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the deal details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.DEALS_CREATE);
    const deal = await createDeal(ctx, input);
    revalidatePath(`/w/${orgSlug}/pipeline`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: { id: deal.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function moveDealStageAction(
  orgSlug: string,
  input: MoveDealStageInput
): Promise<ActionResult> {
  const parsed = moveDealStageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid stage transition.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.DEALS_UPDATE);
    await moveDealToStage(ctx, input);
    revalidatePath(`/w/${orgSlug}/pipeline`);
    revalidatePath(`/w/${orgSlug}/deals/${input.dealId}`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteDealAction(
  orgSlug: string,
  dealId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.DEALS_DELETE);
    await deleteDeal(ctx, dealId);
    revalidatePath(`/w/${orgSlug}/pipeline`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

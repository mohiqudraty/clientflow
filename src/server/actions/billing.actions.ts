"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { UnauthorizedError } from "@/lib/auth/session";
import type { PlanId } from "@/lib/billing/plans";
import { PERMISSIONS } from "@/lib/permissions/constants";
import {
  ForbiddenError,
  requireTenantAction,
  TenantNotFoundError,
} from "@/lib/permissions/guard";
import {
  BillingBusinessError,
  cancelSubscription,
  changeSubscriptionPlan,
} from "@/server/services/billing.service";
import type { ActionResult } from "@/types";

const changePlanSchema = z.object({
  plan: z.enum(["FREE", "PRO", "ENTERPRISE"]),
});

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
  if (error instanceof BillingBusinessError) {
    return { ok: false, code: error.code, message: error.message };
  }
  throw error;
}

export async function changePlanAction(
  orgSlug: string,
  plan: PlanId
): Promise<ActionResult> {
  const parsed = changePlanSchema.safeParse({ plan });
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid plan." };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.BILLING_MANAGE);
    await changeSubscriptionPlan(ctx, parsed.data.plan);
    revalidatePath(`/w/${orgSlug}/billing`);
    revalidatePath(`/w/${orgSlug}/team`);
    revalidatePath(`/w/${orgSlug}/workflows`);
    revalidatePath(`/w/${orgSlug}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function cancelSubscriptionAction(
  orgSlug: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.BILLING_MANAGE);
    await cancelSubscription(ctx);
    revalidatePath(`/w/${orgSlug}/billing`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

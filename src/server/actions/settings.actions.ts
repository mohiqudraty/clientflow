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
  updateOrganizationSettings,
  updateOrgSettingsSchema,
  type UpdateOrgSettingsInput,
} from "@/server/services/settings.service";
import type { ActionResult } from "@/types";

export async function updateOrganizationSettingsAction(
  orgSlug: string,
  input: UpdateOrgSettingsInput
): Promise<ActionResult> {
  const parsed = updateOrgSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the organization settings fields.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.ORG_UPDATE);
    await updateOrganizationSettings(ctx, parsed.data);
    revalidatePath(`/w/${orgSlug}`, "layout");
    revalidatePath(`/w/${orgSlug}/settings`);
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { ok: false, code: "UNAUTHORIZED", message: error.message };
    }
    if (error instanceof ForbiddenError) {
      return { ok: false, code: "FORBIDDEN", message: error.message };
    }
    if (error instanceof TenantNotFoundError) {
      return { ok: false, code: "NOT_FOUND", message: error.message };
    }
    throw error;
  }
}

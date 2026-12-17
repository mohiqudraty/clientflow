"use server";

import { revalidatePath } from "next/cache";
import { requireAuthUser, UnauthorizedError } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import {
  ForbiddenError,
  requireTenantAction,
  TenantNotFoundError,
} from "@/lib/permissions/guard";
import {
  inviteMemberSchema,
  updateMemberRoleSchema,
  type InviteMemberInput,
  type UpdateMemberRoleInput,
} from "@/lib/validation/team";
import {
  acceptInvitation,
  createInvitation,
  removeMember,
  revokeInvitation,
  TeamBusinessError,
  updateMemberRole,
} from "@/server/services/team.service";
import type { ActionResult } from "@/types";

function handleActionError(error: unknown): ActionResult<never> {
  if (error instanceof UnauthorizedError) {
    return { ok: false, code: "UNAUTHORIZED", message: error.message };
  }
  if (error instanceof ForbiddenError) {
    return { ok: false, code: "FORBIDDEN", message: error.message };
  }
  if (error instanceof TenantNotFoundError) {
    return { ok: false, code: "NOT_FOUND", message: error.message };
  }
  if (error instanceof TeamBusinessError) {
    return { ok: false, code: error.code, message: error.message };
  }
  throw error;
}

export async function inviteMemberAction(
  orgSlug: string,
  input: InviteMemberInput
): Promise<
  ActionResult<{
    invitationId: string;
    inviteUrl: string;
    emailDelivered: boolean;
  }>
> {
  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please enter a valid email and role.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TEAM_INVITE);
    const data = await createInvitation(ctx, parsed.data);
    revalidatePath(`/w/${orgSlug}/team`);
    return { ok: true, data };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function revokeInvitationAction(
  orgSlug: string,
  invitationId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TEAM_INVITE);
    await revokeInvitation(ctx, invitationId);
    revalidatePath(`/w/${orgSlug}/team`);
    return { ok: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function updateMemberRoleAction(
  orgSlug: string,
  input: UpdateMemberRoleInput
): Promise<ActionResult> {
  const parsed = updateMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid role update payload.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TEAM_MANAGE);
    await updateMemberRole(ctx, parsed.data);
    revalidatePath(`/w/${orgSlug}/team`);
    return { ok: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function removeMemberAction(
  orgSlug: string,
  membershipId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.TEAM_MANAGE);
    await removeMember(ctx, membershipId);
    revalidatePath(`/w/${orgSlug}/team`);
    return { ok: true, data: undefined };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function acceptInvitationAction(
  rawToken: string
): Promise<ActionResult<{ organizationSlug: string }>> {
  try {
    const user = await requireAuthUser();
    const data = await acceptInvitation(rawToken, user);
    revalidatePath("/onboarding");
    revalidatePath(`/w/${data.organizationSlug}/team`);
    return { ok: true, data };
  } catch (error) {
    return handleActionError(error);
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { requireAuthUser, UnauthorizedError } from "@/lib/auth/session";
import {
  createOrganizationSchema,
  type CreateOrganizationInput,
} from "@/lib/validation/organization";
import {
  createOrganizationForUser,
  SlugConflictError,
} from "@/server/services/organization.service";
import type { ActionResult } from "@/types";

export async function createOrganizationAction(
  input: CreateOrganizationInput
): Promise<ActionResult<{ slug: string }>> {
  let user;
  try {
    user = await requireAuthUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Please sign in to create a workspace.",
      };
    }
    throw error;
  }

  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the organization details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const org = await createOrganizationForUser(user.id, parsed.data);
    revalidatePath("/onboarding");
    return {
      ok: true,
      data: { slug: org.slug },
    };
  } catch (error) {
    if (error instanceof SlugConflictError) {
      return {
        ok: false,
        code: "CONFLICT",
        message: error.message,
      };
    }
    throw error;
  }
}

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
  createCustomerSchema,
  type CreateCustomerInput,
} from "@/lib/validation/crm";
import {
  createCustomer,
  CrmEntityError,
  deleteCustomer,
  restoreCustomer,
  updateCustomer,
} from "@/server/services/customer.service";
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

export async function createCustomerAction(
  orgSlug: string,
  input: CreateCustomerInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the customer fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.CUSTOMERS_CREATE);
    const created = await createCustomer(ctx, input);
    revalidatePath(`/w/${orgSlug}/customers`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function updateCustomerAction(
  orgSlug: string,
  customerId: string,
  input: CreateCustomerInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createCustomerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check the customer fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.CUSTOMERS_UPDATE);
    const updated = await updateCustomer(ctx, customerId, input);
    revalidatePath(`/w/${orgSlug}/customers`);
    revalidatePath(`/w/${orgSlug}/customers/${customerId}`);
    return { ok: true, data: { id: updated.id } };
  } catch (error) {
    return mapError(error);
  }
}

export async function deleteCustomerAction(
  orgSlug: string,
  customerId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.CUSTOMERS_DELETE);
    await deleteCustomer(ctx, customerId);
    revalidatePath(`/w/${orgSlug}/customers`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

export async function restoreCustomerAction(
  orgSlug: string,
  customerId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.CUSTOMERS_DELETE);
    await restoreCustomer(ctx, customerId);
    revalidatePath(`/w/${orgSlug}/customers`);
    revalidatePath(`/w/${orgSlug}`);
    return { ok: true, data: undefined };
  } catch (error) {
    return mapError(error);
  }
}

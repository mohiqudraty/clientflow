"use server";

import { z } from "zod";
import { UnauthorizedError } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import {
  ForbiddenError,
  requireTenantAction,
  TenantNotFoundError,
} from "@/lib/permissions/guard";
import {
  runAiAssistant,
  type AiAssistantMode,
} from "@/server/services/ai-assistant.service";
import { CrmEntityError } from "@/server/services/customer.service";
import type { ActionResult } from "@/types";

const aiRequestSchema = z.object({
  mode: z.enum(["SUMMARIZE_CUSTOMER", "DRAFT_FOLLOW_UP", "EXPLAIN_DEAL_RISK"]),
  customerId: z.string().optional(),
  dealId: z.string().optional(),
});

export async function runAiAssistantAction(
  orgSlug: string,
  input: {
    mode: AiAssistantMode;
    customerId?: string;
    dealId?: string;
  }
): Promise<
  ActionResult<{
    configured: boolean;
    provider: string;
    model?: string;
    content: string;
  }>
> {
  const parsed = aiRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid AI assistant request.",
    };
  }

  try {
    const ctx = await requireTenantAction(orgSlug, PERMISSIONS.AI_USE);
    const res = await runAiAssistant(ctx, parsed.data);
    if (!res.configured) {
      return {
        ok: true,
        data: {
          configured: false,
          provider: res.provider,
          content: res.message,
        },
      };
    }

    return {
      ok: true,
      data: {
        configured: true,
        provider: res.provider,
        model: res.model,
        content: res.content,
      },
    };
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
    if (error instanceof CrmEntityError) {
      return { ok: false, code: error.code, message: error.message };
    }
    return {
      ok: false,
      code: "INTERNAL_ERROR",
      message:
        error instanceof Error
          ? error.message
          : "AI provider request failed.",
    };
  }
}

"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { getDefaultRedirectPath } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "@/lib/validation/auth";
import {
  AuthConflictError,
  RateLimitExceededError,
  registerUser,
} from "@/server/services/auth.service";
import type { ActionResult } from "@/types";

export async function loginAction(
  input: LoginInput
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please check your email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { email, password } = parsed.data;

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        code: "UNAUTHORIZED",
        message: "Invalid email or password.",
      };
    }
    throw error;
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  const redirectTo = user
    ? await getDefaultRedirectPath(user.id)
    : "/onboarding";

  return {
    ok: true,
    data: { redirectTo },
  };
}

export async function registerAction(
  input: RegisterInput
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { name, email, password } = parsed.data;

  try {
    await registerUser({ name, email, password });
  } catch (error) {
    if (error instanceof AuthConflictError) {
      return {
        ok: false,
        code: "CONFLICT",
        message: error.message,
      };
    }
    if (error instanceof RateLimitExceededError) {
      return {
        ok: false,
        code: "RATE_LIMITED",
        message: error.message,
      };
    }
    throw error;
  }

  await signIn("credentials", {
    email,
    password,
    redirect: false,
  });

  return {
    ok: true,
    data: { redirectTo: "/onboarding" },
  };
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

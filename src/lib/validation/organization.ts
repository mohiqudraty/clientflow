import { z } from "zod";

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "auth",
  "login",
  "register",
  "onboarding",
  "invite",
  "settings",
  "billing",
  "w",
  "app",
  "new",
]);

export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD"] as const;

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(80, "Organization name is too long"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Workspace URL slug must be at least 2 characters")
    .max(48, "Workspace URL slug is too long")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug may only contain lowercase letters, numbers, and single hyphens"
    )
    .refine((val) => !RESERVED_SLUGS.has(val), {
      message: "This workspace URL is reserved. Please choose another.",
    }),
  currency: z.enum(SUPPORTED_CURRENCIES),
  timezone: z.string().trim().min(2).max(64),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

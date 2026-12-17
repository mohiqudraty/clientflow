import { z } from "zod";

export const CUSTOMER_STATUSES = [
  "ACTIVE",
  "VIP",
  "INACTIVE",
  "CHURNED",
] as const;

export const LEAD_SOURCES = [
  "WEBSITE",
  "REFERRAL",
  "COLD_OUTREACH",
  "SOCIAL",
  "EVENT",
  "PARTNER",
  "OTHER",
] as const;

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "UNQUALIFIED",
  "CONVERTED",
] as const;

const optionalTrimmed = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name must be at least 2 characters").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || z.string().email().safeParse(v).success, {
      message: "Please enter a valid email",
    })
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  phone: optionalTrimmed,
  company: optionalTrimmed,
  website: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^https?:\/\/.+/.test(v),
      "Website must start with http:// or https://"
    )
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  industry: optionalTrimmed,
  status: z.enum(CUSTOMER_STATUSES),
  ownerId: optionalTrimmed,
  tagsInput: z.string().optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  name: z.string().trim().min(2, "Customer name must be at least 2 characters").max(120),
  status: z.enum(CUSTOMER_STATUSES),
});

export const createLeadSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  phone: optionalTrimmed,
  company: optionalTrimmed,
  jobTitle: optionalTrimmed,
  source: z.enum(LEAD_SOURCES),
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED"]),
  score: z.coerce.number().int().min(0).max(100),
  estimatedValue: z
    .union([z.literal(""), z.coerce.number().min(0, "Value cannot be negative")])
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  ownerId: optionalTrimmed,
});

export const updateLeadStatusSchema = z.object({
  leadId: z.string().min(1),
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED"]),
});

export const convertLeadSchema = z.object({
  leadId: z.string().min(1),
  createDeal: z.boolean(),
  dealTitle: optionalTrimmed,
  dealValue: z
    .union([z.literal(""), z.coerce.number().min(0, "Deal value cannot be negative")])
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
});

export type CreateCustomerInput = z.input<typeof createCustomerSchema>;
export type CreateLeadInput = z.input<typeof createLeadSchema>;
export type ConvertLeadInput = z.input<typeof convertLeadSchema>;

export function parseTags(tagsInput?: string): string[] {
  if (!tagsInput) return [];
  return Array.from(
    new Set(
      tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 10);
}

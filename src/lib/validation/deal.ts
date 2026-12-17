import { z } from "zod";

const optionalTrimmed = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

export const createDealSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Deal title must be at least 2 characters")
    .max(140),
  value: z.coerce.number().min(0, "Deal value cannot be negative"),
  pipelineId: z.string().min(1, "Pipeline is required"),
  stageId: z.string().min(1, "Stage is required"),
  customerId: optionalTrimmed,
  ownerId: optionalTrimmed,
  probability: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(100)])
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  expectedCloseDate: optionalTrimmed,
});

export const moveDealStageSchema = z.object({
  dealId: z.string().min(1, "Deal ID is required"),
  stageId: z.string().min(1, "Stage ID is required"),
  lostReason: optionalTrimmed,
});

export type CreateDealInput = z.input<typeof createDealSchema>;
export type MoveDealStageInput = z.input<typeof moveDealStageSchema>;

import { z } from "zod";

export const WORKFLOW_EVENTS = [
  "LEAD_CREATED",
  "LEAD_STATUS_CHANGED",
  "DEAL_CREATED",
  "DEAL_STAGE_CHANGED",
  "CUSTOMER_CREATED",
  "TASK_OVERDUE",
] as const;

export const CONDITION_OPERATORS = [
  "equals",
  "not_equals",
  "contains",
  "gt",
  "gte",
  "lt",
  "in",
] as const;

export const CONDITION_FIELDS = [
  { value: "lead.source", label: "Lead Source" },
  { value: "lead.status", label: "Lead Status" },
  { value: "lead.score", label: "Lead Score" },
  { value: "lead.estimatedValue", label: "Lead Est. Value" },
  { value: "deal.value", label: "Deal Value" },
  { value: "deal.status", label: "Deal Status" },
  { value: "deal.stageName", label: "Deal Stage Name" },
  { value: "customer.status", label: "Customer Status" },
] as const;

export const conditionRuleSchema = z.object({
  field: z.string().min(1).max(64),
  operator: z.enum(CONDITION_OPERATORS),
  value: z.union([z.string(), z.number(), z.array(z.string())]),
});

export const conditionGroupSchema = z.object({
  operator: z.enum(["AND", "OR"]),
  rules: z.array(conditionRuleSchema).max(10),
});

export const workflowActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("ASSIGN_OWNER"),
    config: z.object({
      userId: z.string().min(1, "Assignee is required"),
    }),
  }),
  z.object({
    type: z.literal("CREATE_TASK"),
    config: z.object({
      title: z.string().trim().min(2, "Task title is required").max(160),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
      dueInHours: z.coerce.number().int().min(1).max(720).default(24),
      assigneeId: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal("SEND_NOTIFICATION"),
    config: z.object({
      userId: z.string().min(1, "Recipient is required"),
      title: z.string().trim().min(2).max(120),
      body: z.string().trim().min(2).max(400),
    }),
  }),
  z.object({
    type: z.literal("SEND_EMAIL"),
    config: z.object({
      to: z.string().trim().email("Valid email address required"),
      subject: z.string().trim().min(2).max(160),
      body: z.string().trim().min(2).max(2000),
    }),
  }),
  z.object({
    type: z.literal("ADD_NOTE"),
    config: z.object({
      content: z.string().trim().min(2).max(2000),
    }),
  }),
]);

export const createWorkflowSchema = z.object({
  name: z.string().trim().min(2, "Workflow name is required").max(120),
  description: z.string().trim().max(400).optional(),
  isActive: z.boolean(),
  eventType: z.enum(WORKFLOW_EVENTS),
  conditions: conditionGroupSchema,
  actions: z
    .array(workflowActionSchema)
    .min(1, "Add at least one action")
    .max(8, "Maximum 8 actions per workflow"),
});

export type ConditionRule = z.infer<typeof conditionRuleSchema>;
export type ConditionGroup = z.infer<typeof conditionGroupSchema>;
export type WorkflowActionConfig = z.infer<typeof workflowActionSchema>;
export type CreateWorkflowInput = z.input<typeof createWorkflowSchema>;

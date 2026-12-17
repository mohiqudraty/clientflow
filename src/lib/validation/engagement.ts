import { z } from "zod";

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const TASK_STATUSES = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const;
export const MANUAL_ACTIVITY_TYPES = ["CALL", "EMAIL", "MEETING"] as const;

const optionalTrimmed = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required").max(160),
  description: optionalTrimmed,
  priority: z.enum(TASK_PRIORITIES),
  dueDate: optionalTrimmed,
  assigneeId: optionalTrimmed,
  customerId: optionalTrimmed,
  leadId: optionalTrimmed,
  dealId: optionalTrimmed,
});

export const updateTaskStatusSchema = z.object({
  taskId: z.string().min(1),
  status: z.enum(TASK_STATUSES),
});

export const createNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Note content cannot be empty")
    .max(4000, "Note is too long"),
  isPinned: z.boolean().optional(),
  customerId: optionalTrimmed,
  leadId: optionalTrimmed,
  dealId: optionalTrimmed,
});

export const logActivitySchema = z.object({
  type: z.enum(MANUAL_ACTIVITY_TYPES),
  title: z.string().trim().min(2, "Activity summary is required").max(180),
  description: optionalTrimmed,
  customerId: optionalTrimmed,
  leadId: optionalTrimmed,
  dealId: optionalTrimmed,
});

export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type UpdateTaskStatusInput = z.input<typeof updateTaskStatusSchema>;
export type CreateNoteInput = z.input<typeof createNoteSchema>;
export type LogActivityInput = z.input<typeof logActivitySchema>;

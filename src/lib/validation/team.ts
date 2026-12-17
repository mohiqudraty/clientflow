import { z } from "zod";

export const INVITABLE_ROLES = [
  "ADMIN",
  "SALES_MANAGER",
  "SALES_REP",
  "MEMBER",
] as const;

export const ALL_ROLE_KEYS = [
  "OWNER",
  "ADMIN",
  "SALES_MANAGER",
  "SALES_REP",
  "MEMBER",
] as const;

export const inviteMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address"),
  roleKey: z.enum(INVITABLE_ROLES),
});

export const updateMemberRoleSchema = z.object({
  membershipId: z.string().min(1, "Membership ID is required"),
  roleKey: z.enum(ALL_ROLE_KEYS),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

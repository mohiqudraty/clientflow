import type { RoleKey } from "@/types";

export interface PermissionDefinition {
  key: string;
  module: string;
  description: string;
}

export const PERMISSIONS = {
  // Organization & Settings
  ORG_READ: "org:read",
  ORG_UPDATE: "org:update",
  ORG_DELETE: "org:delete",

  // Team & Invitations
  TEAM_READ: "team:read",
  TEAM_INVITE: "team:invite",
  TEAM_MANAGE: "team:manage",

  // Customers
  CUSTOMERS_READ: "customers:read",
  CUSTOMERS_CREATE: "customers:create",
  CUSTOMERS_UPDATE: "customers:update",
  CUSTOMERS_DELETE: "customers:delete",

  // Leads
  LEADS_READ: "leads:read",
  LEADS_CREATE: "leads:create",
  LEADS_UPDATE: "leads:update",
  LEADS_CONVERT: "leads:convert",
  LEADS_DELETE: "leads:delete",

  // Pipelines & Deals
  PIPELINES_MANAGE: "pipelines:manage",
  DEALS_READ: "deals:read",
  DEALS_CREATE: "deals:create",
  DEALS_UPDATE: "deals:update",
  DEALS_DELETE: "deals:delete",

  // Tasks, Activities & Notes
  TASKS_READ: "tasks:read",
  TASKS_WRITE: "tasks:write",
  ACTIVITIES_READ: "activities:read",
  ACTIVITIES_WRITE: "activities:write",

  // Workflows
  WORKFLOWS_READ: "workflows:read",
  WORKFLOWS_WRITE: "workflows:write",
  WORKFLOWS_DELETE: "workflows:delete",

  // Analytics & AI
  ANALYTICS_READ: "analytics:read",
  AI_USE: "ai:use",

  // Billing & Audit
  BILLING_READ: "billing:read",
  BILLING_MANAGE: "billing:manage",
  AUDIT_READ: "audit:read",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { key: PERMISSIONS.ORG_READ, module: "organization", description: "View organization profile and settings" },
  { key: PERMISSIONS.ORG_UPDATE, module: "organization", description: "Update organization settings" },
  { key: PERMISSIONS.ORG_DELETE, module: "organization", description: "Delete or archive organization" },

  { key: PERMISSIONS.TEAM_READ, module: "team", description: "View organization members" },
  { key: PERMISSIONS.TEAM_INVITE, module: "team", description: "Invite new team members" },
  { key: PERMISSIONS.TEAM_MANAGE, module: "team", description: "Manage member roles and remove members" },

  { key: PERMISSIONS.CUSTOMERS_READ, module: "customers", description: "View customers" },
  { key: PERMISSIONS.CUSTOMERS_CREATE, module: "customers", description: "Create customers" },
  { key: PERMISSIONS.CUSTOMERS_UPDATE, module: "customers", description: "Update customers" },
  { key: PERMISSIONS.CUSTOMERS_DELETE, module: "customers", description: "Delete customers" },

  { key: PERMISSIONS.LEADS_READ, module: "leads", description: "View leads" },
  { key: PERMISSIONS.LEADS_CREATE, module: "leads", description: "Create leads" },
  { key: PERMISSIONS.LEADS_UPDATE, module: "leads", description: "Update leads" },
  { key: PERMISSIONS.LEADS_CONVERT, module: "leads", description: "Convert leads into customers and deals" },
  { key: PERMISSIONS.LEADS_DELETE, module: "leads", description: "Delete leads" },

  { key: PERMISSIONS.PIPELINES_MANAGE, module: "deals", description: "Create and edit pipelines and stages" },
  { key: PERMISSIONS.DEALS_READ, module: "deals", description: "View deals" },
  { key: PERMISSIONS.DEALS_CREATE, module: "deals", description: "Create deals" },
  { key: PERMISSIONS.DEALS_UPDATE, module: "deals", description: "Update and move deals" },
  { key: PERMISSIONS.DEALS_DELETE, module: "deals", description: "Delete deals" },

  { key: PERMISSIONS.TASKS_READ, module: "tasks", description: "View tasks" },
  { key: PERMISSIONS.TASKS_WRITE, module: "tasks", description: "Create, update, and complete tasks" },
  { key: PERMISSIONS.ACTIVITIES_READ, module: "activities", description: "View activity timeline and notes" },
  { key: PERMISSIONS.ACTIVITIES_WRITE, module: "activities", description: "Log activities and notes" },

  { key: PERMISSIONS.WORKFLOWS_READ, module: "workflows", description: "View workflow rules and executions" },
  { key: PERMISSIONS.WORKFLOWS_WRITE, module: "workflows", description: "Create, edit, and toggle workflows" },
  { key: PERMISSIONS.WORKFLOWS_DELETE, module: "workflows", description: "Delete workflows" },

  { key: PERMISSIONS.ANALYTICS_READ, module: "analytics", description: "View sales analytics and predictions" },
  { key: PERMISSIONS.AI_USE, module: "ai", description: "Use the AI Sales Assistant" },

  { key: PERMISSIONS.BILLING_READ, module: "billing", description: "View subscription and invoices" },
  { key: PERMISSIONS.BILLING_MANAGE, module: "billing", description: "Upgrade, downgrade, or cancel subscriptions" },
  { key: PERMISSIONS.AUDIT_READ, module: "audit", description: "View organization audit logs" },
];

const ALL_PERMISSIONS = PERMISSION_CATALOG.map((p) => p.key) as PermissionKey[];

export const ROLE_PERMISSION_MATRIX: Record<RoleKey, PermissionKey[]> = {
  OWNER: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter(
    (key) => key !== PERMISSIONS.ORG_DELETE && key !== PERMISSIONS.BILLING_MANAGE
  ),
  SALES_MANAGER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.TEAM_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.CUSTOMERS_CREATE,
    PERMISSIONS.CUSTOMERS_UPDATE,
    PERMISSIONS.CUSTOMERS_DELETE,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_CREATE,
    PERMISSIONS.LEADS_UPDATE,
    PERMISSIONS.LEADS_CONVERT,
    PERMISSIONS.LEADS_DELETE,
    PERMISSIONS.PIPELINES_MANAGE,
    PERMISSIONS.DEALS_READ,
    PERMISSIONS.DEALS_CREATE,
    PERMISSIONS.DEALS_UPDATE,
    PERMISSIONS.DEALS_DELETE,
    PERMISSIONS.TASKS_READ,
    PERMISSIONS.TASKS_WRITE,
    PERMISSIONS.ACTIVITIES_READ,
    PERMISSIONS.ACTIVITIES_WRITE,
    PERMISSIONS.WORKFLOWS_READ,
    PERMISSIONS.WORKFLOWS_WRITE,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AI_USE,
  ],
  SALES_REP: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.TEAM_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.CUSTOMERS_CREATE,
    PERMISSIONS.CUSTOMERS_UPDATE,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_CREATE,
    PERMISSIONS.LEADS_UPDATE,
    PERMISSIONS.LEADS_CONVERT,
    PERMISSIONS.DEALS_READ,
    PERMISSIONS.DEALS_CREATE,
    PERMISSIONS.DEALS_UPDATE,
    PERMISSIONS.TASKS_READ,
    PERMISSIONS.TASKS_WRITE,
    PERMISSIONS.ACTIVITIES_READ,
    PERMISSIONS.ACTIVITIES_WRITE,
    PERMISSIONS.WORKFLOWS_READ,
    PERMISSIONS.ANALYTICS_READ,
    PERMISSIONS.AI_USE,
  ],
  MEMBER: [
    PERMISSIONS.ORG_READ,
    PERMISSIONS.TEAM_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.DEALS_READ,
    PERMISSIONS.TASKS_READ,
    PERMISSIONS.TASKS_WRITE,
    PERMISSIONS.ACTIVITIES_READ,
    PERMISSIONS.ACTIVITIES_WRITE,
    PERMISSIONS.ANALYTICS_READ,
  ],
};

export const ROLE_DISPLAY_META: Record<
  RoleKey,
  { name: string; description: string }
> = {
  OWNER: {
    name: "Owner",
    description: "Full administrative, billing, and workspace ownership.",
  },
  ADMIN: {
    name: "Administrator",
    description: "Manage team, CRM data, workflows, and organization settings.",
  },
  SALES_MANAGER: {
    name: "Sales Manager",
    description: "Manage pipelines, team deals, leads, customers, and workflows.",
  },
  SALES_REP: {
    name: "Sales Representative",
    description: "Manage customers, leads, deals, tasks, and AI drafts.",
  },
  MEMBER: {
    name: "Member",
    description: "Read-only CRM access with task and activity participation.",
  },
};

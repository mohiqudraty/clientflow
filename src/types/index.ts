export type ActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PLAN_LIMIT_REACHED"
  | "INTERNAL_ERROR";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: ActionErrorCode;
      message: string;
      fieldErrors?: Record<string, string[]>;
    };

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type RoleKey =
  | "OWNER"
  | "ADMIN"
  | "SALES_MANAGER"
  | "SALES_REP"
  | "MEMBER";

export interface TenantContext {
  userId: string;
  userEmail: string;
  isPlatformAdmin: boolean;
  organizationId: string;
  organizationSlug: string;
  membershipId: string;
  role: RoleKey;
  permissions: ReadonlySet<string>;
}

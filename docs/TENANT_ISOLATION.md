# ClientFlow — Multi-Tenancy & Tenant Isolation

## 4-Layer Defense-in-Depth Model

1. **Authentication (Auth.js v5)**: Every protected request verifies an HTTP-only, signed JWT session cookie (`getCurrentUser` / `requireAuthPage` / `requireAuthUser`).
2. **Slug-Scoped Tenant Resolution (`src/lib/permissions/guard.ts`)**: Workspaces live under `/w/[orgSlug]/...`. `requireTenantPage()` and `requireTenantAction()` verify that the authenticated user holds an `ACTIVE` `Membership` for that organization and load their exact `RolePermission` set. Non-members receive `404 Not Found` to prevent workspace slug enumeration.
3. **Service-Layer Tenant Scoping & FK Verification**:
   - Every query filters by `organizationId: ctx.organizationId` (and `deletedAt: null` on soft-deletable entities).
   - Every relational write (assigning `ownerId`, linking `customerId` to a `Deal`, moving a `Deal` to a `PipelineStage`, attaching a `Task`/`Note`) verifies that the referenced record belongs to the exact same `organizationId`.
4. **PostgreSQL Row-Level Security (`prisma/sql/rls.sql` + `src/lib/db/tenant.ts`)**: `withTenantTransaction()` sets transaction-local `app.current_org_id` via parameterized `SELECT set_config('app.current_org_id', $1, true)` to pair with PostgreSQL RLS policies.

## Automated Verification

`src/server/services/__tests__/tenant-isolation.test.ts` runs against the two seeded organizations (**Acme Revenue** and **Northstar Labs**) and explicitly asserts that Org A cannot:
- Read Org B's customer or deal by ID
- Delete Org B's customer
- Move Org B's deal into Org A's stage
- Create a deal in Org A linked to Org B's customer (cross-tenant FK injection)

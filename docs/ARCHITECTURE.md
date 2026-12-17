# ClientFlow — System Architecture

## Application Layering

ClientFlow uses a strict separation between presentation, transport, domain logic, and persistence inside a single Next.js 16 App Router codebase (no separate Express server):

1. **App Router Pages (`src/app/`)**: Server Components for authenticated initial data reads wrapped in `<Suspense>` for Next.js 16 Partial Prerendering.
2. **Feature UI Modules (`src/features/`)**: Interactive Client Components (Kanban board, Workflow builder, Recharts analytics, Command search, forms).
3. **Server Actions (`src/server/actions/`)**: Authenticated UI mutation entry points validating inputs with Zod, resolving `TenantContext`, calling domain services, and revalidating affected paths.
4. **Route Handlers (`src/app/api/`)**: HTTP endpoints for Auth.js (`/api/auth/[...nextauth]`), Stripe webhooks (`/api/webhooks/stripe`), workspace search (`/api/w/[orgSlug]/search`), and health monitoring (`/api/health`).
5. **Domain Services (`src/server/services/`)**: `server-only` business services owning Prisma transactions, RBAC assertions, cross-tenant foreign-key checks, activity logging, audit trails, and workflow event dispatch.
6. **Database Layer (`prisma/schema.prisma`, `src/lib/db/`)**: 25 relational PostgreSQL tables on Neon (`DATABASE_URL` pooled + `DIRECT_URL` direct) with composite tenant indexes and soft deletion (`deletedAt`).

## Key Engineering Patterns

- **Atomic Multi-Step Transactions**: Organization provisioning (`createOrganizationForUser`), Lead conversion (`convertLead`), and Invitation acceptance (`acceptInvitation`) run inside `prisma.$transaction` so partial state can never occur.
- **Compile-Time Secret Boundaries**: All database, auth, email, AI, and environment modules import `"server-only"`, preventing accidental bundling into Client Components.
- **HTTP Security Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` are configured globally in `next.config.ts`.

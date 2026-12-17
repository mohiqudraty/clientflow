# ClientFlow — Multi-Tenant CRM & Revenue Automation SaaS

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://clientflow-omega-woad.vercel.app/)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)

**Live Application**: [https://clientflow-omega-woad.vercel.app](https://clientflow-omega-woad.vercel.app/)  
**Repository**: [https://github.com/mohiqudraty/clientflow](https://github.com/mohiqudraty/clientflow)

ClientFlow is a production-oriented, multi-tenant B2B CRM platform enabling organizations to register isolated workspaces, invite teams with role-based permissions, manage customers, leads, Kanban deal pipelines, tasks, unified activity timelines, declarative workflow automations, explainable sales forecasting, privacy-guarded AI drafts, and subscription billing.

---

## Key Capabilities

- **Strict Multi-Tenant Isolation**: Slug-scoped workspaces (`/w/[orgSlug]`), server-enforced `TenantContext` + RBAC (`OWNER`, `ADMIN`, `SALES_MANAGER`, `SALES_REP`, `MEMBER`), cross-tenant foreign-key verification, PostgreSQL Row-Level Security (`prisma/sql/rls.sql`), and live cross-tenant isolation tests.
- **Team Invitations & Governance**: Cryptographic SHA-256 hashed invite tokens (`/invite/[token]`), email-bound acceptance, seat-limit enforcement, last-owner protection, and immutable `AuditLog` trails.
- **Customers & Leads**: Searchable, filtered, paginated tables, **Archived** tabs with one-click **Restore**, detail pages, and atomic **Lead → Customer + Deal** Prisma transactions.
- **Interactive Kanban Sales Pipeline**: Drag-and-drop deal stages with optimistic updates, weighted forecasting, and automatic `WON`/`LOST` transitions.
- **Tasks, Notes, Activity Timeline & Notifications**: Assignable follow-ups with overdue filters, inline note/call/email/meeting logging, `Ctrl+K` tenant-scoped command search, and a live header Notification Bell.
- **Visual Workflow Automation Engine**: Declarative JSON AST (`WHEN → IF → THEN`) with zero arbitrary JavaScript execution, prototype-pollution protection, execution history, and retry controls.
- **Predictive Sales Intelligence**: Deterministic, explainable deal conversion estimates and 14-day inactivity risk detection (always presented as statistical estimates, never guarantees).
- **AI Sales Assistant**: Multi-provider LLM gateway (Gemini / OpenAI / Anthropic) with PII redaction (`redactSensitiveText`) and mandatory human review before external sending.
- **Sales Analytics, Billing & Platform Admin**: Recharts visualizations, Free/Pro/Enterprise plan enforcement, constant-time HMAC-SHA256 Stripe webhook verification (`/api/webhooks/stripe`), and a guarded `/admin` console.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack, Partial Prerendering), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui patterns, Lucide Icons, Sonner Toasts, Recharts |
| **Backend & Auth** | Server Components, Server Actions, Route Handlers, Auth.js v5 (JWT sessions), Zod |
| **Database** | PostgreSQL (Neon pooled + direct URLs), Prisma 6 ORM, PostgreSQL RLS |
| **Testing** | Vitest (unit + live cross-tenant isolation integration tests), Playwright E2E |

---

## Demo Accounts (Seeded Local / Demo Environment)

Password for all seeded demo accounts: `Password123!`

| Email | Role & Workspace |
|---|---|
| `admin@clientflow.dev` | Platform Admin + Owner of **Acme Revenue** (`/w/acme-revenue`) |
| `manager@acme.dev` | Sales Manager at **Acme Revenue** |
| `rep@acme.dev` | Sales Rep at **Acme Revenue** |
| `owner@northstar.dev` | Owner of **Northstar Labs** (`/w/northstar-labs`) |
| `rep@northstar.dev` | Sales Rep at **Northstar Labs** |

---

## Run Locally

Requires **Node.js >= 22** (tested on Node 24), **pnpm 10**, and a **PostgreSQL** database (local or Neon).

```bash
git clone https://github.com/mohiqudraty/clientflow.git
cd clientflow
pnpm install --frozen-lockfile
cp .env.example .env
```

Update `.env` with your PostgreSQL `DATABASE_URL` & `DIRECT_URL` and a 32+ byte random `AUTH_SECRET`, then run migrations and seed:

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## Verification & Scripts

```bash
pnpm test        # Run Vitest unit + cross-tenant isolation integration tests
pnpm test:e2e    # Run Playwright E2E specs
pnpm typecheck   # Next.js route typegen + TypeScript strict check
pnpm lint        # ESLint
pnpm build       # Production build (Turbopack)
pnpm db:studio   # Prisma Studio
```

---

## Deployment on Vercel

1. Import this repository into [Vercel](https://vercel.com) (Node.js `22.x` or `24.x`).
2. Set your Production Environment Variables:
   - `DATABASE_URL` (Neon pooled URL)
   - `DIRECT_URL` (Neon direct URL)
   - `AUTH_SECRET` (32+ char random secret)
   - `AUTH_URL` & `NEXT_PUBLIC_APP_URL` (`https://clientflow-omega-woad.vercel.app`)
   - Optional: `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `RESEND_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS`
3. Deploy — `postinstall` automatically runs `prisma generate`.

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Multi-Tenancy & Tenant Isolation](docs/TENANT_ISOLATION.md)
- [Workflow Automation Engine](docs/WORKFLOW_ENGINE.md)
- [Portfolio Presentation Notes](docs/PORTFOLIO_NOTES.md)

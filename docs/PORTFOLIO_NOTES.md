# ClientFlow — Portfolio Presentation Notes

- **Live Demo**: [https://clientflow-omega-woad.vercel.app](https://clientflow-omega-woad.vercel.app/)
- **Source Code**: [https://github.com/mohiqudraty/clientflow](https://github.com/mohiqudraty/clientflow)

## Elevator Pitch
**ClientFlow** is a full-stack, multi-tenant B2B CRM SaaS platform built with Next.js 16 App Router, TypeScript, PostgreSQL (Neon), Prisma, and Auth.js v5—featuring strict organization isolation, RBAC, drag-and-drop sales pipelines, a declarative workflow automation engine, explainable predictive sales intelligence, and a PII-redacted AI sales assistant.

## Highlighted Engineering Decisions for Interviews
1. **Multi-Tenancy Without Cross-Tab Confusion**: Slug-scoped URLs (`/w/[orgSlug]`) paired with server-side `TenantContext`, cross-tenant foreign-key verification, PostgreSQL RLS policies, and live cross-tenant isolation tests.
2. **Safe Workflow Automation**: Declarative Zod-validated JSON AST + pure condition evaluator instead of arbitrary user JS execution, with per-step execution logs and retry tracking.
3. **Explainable vs. Black-Box Intelligence**: Deterministic statistical deal risk scoring works with zero external API keys and explains every positive/negative factor; optional LLM integration adds PII-redacted follow-up drafts with a mandatory human review gate.
4. **Idempotent SaaS Billing**: Constant-time HMAC-SHA256 Stripe webhook verification (`crypto.timingSafeEqual`) + unique `WebhookEvent.eventId` deduplication.

## Recommended Portfolio Screenshots
1. **Landing Page** (`/`) — Hero & architecture highlights
2. **Workspace Dashboard** (`/w/acme-revenue`) — Live KPIs, top opportunities with `Inactive 14d+` warning, activity feed
3. **Interactive Kanban Pipeline** (`/w/acme-revenue/pipeline`) — Drag-and-drop deal stages & weighted forecast
4. **Deal Detail + Predictive Intelligence** (`/w/acme-revenue/deals/[id]`) — Explainable win probability factors & AI assistant
5. **Visual Workflow Builder** (`/w/acme-revenue/workflows`) — WHEN → IF → THEN visual rule cards & execution history
6. **Sales Analytics** (`/w/acme-revenue/analytics`) — Recharts funnel & rep leaderboard

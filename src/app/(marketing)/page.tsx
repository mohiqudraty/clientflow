import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const capabilities = [
  {
    icon: Building2,
    title: "Strict Multi-Tenant Isolation",
    description:
      "Each organization has a private workspace with server-enforced role permissions and organization-scoped data access.",
  },
  {
    icon: Layers,
    title: "Interactive Sales Pipelines",
    description:
      "Track leads from capture to conversion, manage customizable Kanban deal stages, and keep every team aligned on weighted revenue.",
  },
  {
    icon: GitBranch,
    title: "Visual Workflow Automation",
    description:
      "Automate lead routing, follow-up tasks, and alerts with safe, declarative triggers, conditions, execution logs, and retry handling.",
  },
  {
    icon: TrendingUp,
    title: "Explainable Sales Intelligence",
    description:
      "Identify at-risk deals and estimate conversion probability using transparent historical signals—never black-box guesswork.",
  },
  {
    icon: Activity,
    title: "Unified Activity Timeline",
    description:
      "Every call, email, meeting, note, task, and stage change captured in a chronological customer record across your entire team.",
  },
  {
    icon: Sparkles,
    title: "Human-Reviewed AI Assistant",
    description:
      "Summarize customer history, spot missing deal data, and draft follow-up messages with privacy controls and mandatory review.",
  },
];

const architectureHighlights = [
  { label: "Tenant Isolation", value: "Organization-Scoped" },
  { label: "RBAC Matrix", value: "6 Granular Roles" },
  { label: "Automation Engine", value: "Declarative JSON AST" },
  { label: "Auditability", value: "Audit Logs" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white text-sm font-bold shadow-xs">
              CF
            </span>
            <span className="text-base">ClientFlow</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-foreground transition-colors">
              Architecture
            </a>
            <Link href="/api/health" className="hover:text-foreground transition-colors">
              System Status
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/register">
                Start Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-white via-white to-slate-50/90">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-indigo-100/60 blur-3xl"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 md:py-32">
            <div className="max-w-3xl">
              <Badge variant="outline" className="mb-5 gap-1.5 border-indigo-200 bg-indigo-50/70 text-indigo-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Multi-Tenant B2B CRM Platform
              </Badge>

              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl md:text-6xl leading-[1.1]">
                Revenue operations built for isolated teams and predictable growth.
              </h1>

              <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-2xl">
                ClientFlow brings customers, leads, Kanban deal pipelines, declarative workflow
                automation, and explainable sales intelligence into one multi-tenant workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" className="bg-brand hover:bg-brand/90 text-white" asChild>
                  <Link href="/register">
                    Create Organization
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/login">Sign in to Workspace</Link>
                </Button>
              </div>
            </div>

            {/* Architecture Metric Strip */}
            <div
              id="architecture"
              className="mt-16 grid grid-cols-2 gap-4 border-t border-border pt-10 md:grid-cols-4"
            >
              {architectureHighlights.map((item) => (
                <div key={item.label} className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="text-base font-semibold text-foreground">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="capabilities" className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              Core Platform
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Everything modern revenue teams need—engineered cleanly.
            </h2>
            <p className="mt-3 text-muted-foreground">
              Designed from the database up with PostgreSQL relational integrity, server-enforced
              permissions, and zero client-side trust assumptions.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} className="transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base">{cap.title}</CardTitle>
                    <CardDescription className="pt-1 leading-relaxed">
                      {cap.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent />
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
          <p>© 2026 ClientFlow. Multi-Tenant CRM SaaS.</p>
          <div className="flex items-center gap-5">
            <Link href="/api/health" className="hover:text-foreground transition-colors">
              Health API
            </Link>
            <Link href="/login" className="hover:text-foreground transition-colors">
              Workspace Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

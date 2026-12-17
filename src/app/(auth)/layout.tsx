import Link from "next/link";
import { ShieldCheck, Sparkles, Workflow } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-slate-950 p-12 text-slate-100">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white text-sm font-bold">
            CF
          </span>
          <span className="text-lg">ClientFlow</span>
        </Link>

        <div className="space-y-8 max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight leading-snug">
            Multi-tenant CRM engineered for revenue clarity and team velocity.
          </h1>
          <div className="space-y-5 text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Tenant-Isolated Workspaces</p>
                <p className="text-slate-400 mt-0.5">
                  Strict organization scoping, RBAC permissions, and immutable audit logs.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Workflow className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Declarative Workflow Engine</p>
                <p className="text-slate-400 mt-0.5">
                  Automate lead assignment, follow-ups, and deal alerts with full execution history.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Explainable Sales Intelligence</p>
                <p className="text-slate-400 mt-0.5">
                  Spot stalled opportunities early with transparent conversion factors.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          ClientFlow SaaS Platform • Encrypted HTTP-only sessions
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white text-sm font-bold">
                CF
              </span>
              <span>ClientFlow</span>
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

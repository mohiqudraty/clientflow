import { ArrowRight, Building2, LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateOrgForm } from "@/features/organizations/components/create-org-form";
import { requireAuthPage } from "@/lib/auth/session";
import { listUserOrganizations } from "@/lib/permissions/guard";
import { logoutAction } from "@/server/actions/auth.actions";

export const metadata: Metadata = {
  title: "Workspaces & Onboarding",
};

async function OnboardingContent() {
  const user = await requireAuthPage();
  const organizations = await listUserOrganizations(user.id);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white text-sm font-bold">
              CF
            </span>
            <span>ClientFlow</span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.email}
            </span>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome, {user.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Open one of your workspaces or provision a new isolated organization.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 items-start">
          {/* Existing Workspaces */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Your workspaces</CardTitle>
              <CardDescription>
                {organizations.length > 0
                  ? "Select an organization to enter its isolated CRM workspace."
                  : "You don't belong to any organization yet. Create your first workspace on the right."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {organizations.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <Building2 className="mx-auto h-8 w-8 text-muted-foreground/60" />
                  <p className="mt-2 text-sm font-medium">No workspaces yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Create an organization or accept a team invitation link.
                  </p>
                </div>
              ) : (
                organizations.map((org) => (
                  <Link
                    key={org.id}
                    href={`/w/${org.slug}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-background p-4 transition-colors hover:border-brand/50 hover:bg-accent/40"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {org.name}
                        </span>
                        <Badge variant="secondary">{org.plan}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">
                        /w/{org.slug} · {org.roleName}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Create New Workspace */}
          <CreateOrgForm />
        </div>
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
          Loading workspaces...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}

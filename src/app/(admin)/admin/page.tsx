import { ArrowLeft, Building2, Shield, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAuthPage } from "@/lib/auth/session";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getPlatformAdminOverview } from "@/server/services/admin.service";

export const metadata: Metadata = {
  title: "Platform Administration",
};

async function AdminContent() {
  const user = await requireAuthPage();
  if (!user.isPlatformAdmin) {
    notFound();
  }

  const data = await getPlatformAdminOverview();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-slate-950 text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5 font-semibold">
            <Shield className="h-5 w-5 text-amber-400" />
            <span>ClientFlow Platform Administration</span>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Workspaces
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Organizations</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <p className="text-2xl font-semibold">{data.metrics.orgCount}</p>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Registered Users</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <p className="text-2xl font-semibold">{data.metrics.userCount}</p>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Platform Deals</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{data.metrics.dealCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Aggregate Won Revenue</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">
                {formatCurrency(data.metrics.totalWonRevenue)}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Registered Organizations</CardTitle>
            <CardDescription>
              Multi-tenant directory with subscription tier and record counts.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Organization</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Members</th>
                    <th className="px-4 py-3">Customers</th>
                    <th className="px-4 py-3">Deals</th>
                    <th className="px-4 py-3">Workflows</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.organizations.map((org) => (
                    <tr key={org.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{org.name}</p>
                        <p className="text-xs font-mono text-muted-foreground">
                          /w/{org.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">{org.plan}</Badge>
                      </td>
                      <td className="px-4 py-3">{org.memberCount}</td>
                      <td className="px-4 py-3">{org.customerCount}</td>
                      <td className="px-4 py-3">{org.dealCount}</td>
                      <td className="px-4 py-3">{org.workflowCount}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDate(org.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function PlatformAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background text-sm text-muted-foreground">
          Loading platform console...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}

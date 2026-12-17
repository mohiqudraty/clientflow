import {
  Activity,
  ArrowLeft,
  Building2,
  Globe,
  Mail,
  Phone,
  Target,
} from "lucide-react";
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
import { EntityEngagementBar } from "@/features/activities/components/entity-engagement-bar";
import { AiAssistantPanel } from "@/features/ai/components/ai-assistant-panel";
import { isAiProviderConfigured } from "@/lib/ai/provider";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getCustomerById } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Customer Details",
};

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ orgSlug: string; customerId: string }>;
}) {
  const { orgSlug, customerId } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.CUSTOMERS_READ);
  const data = await getCustomerById(ctx, customerId);

  if (!data) {
    notFound();
  }

  const { customer } = data;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/w/${orgSlug}/customers`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {customer.name}
              </h1>
              <Badge variant="success">{customer.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {customer.company ?? "Independent Account"}
              {customer.industry ? ` · ${customer.industry}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customer.tags.map((tag) => (
              <Badge key={tag} variant="outline">
                #{tag}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* Contact Info Card */}
      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{customer.email ?? "No email"}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
            <span>{customer.phone ?? "No phone"}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{customer.website ?? "No website"}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
            <span>Owner: {customer.owner?.name ?? "Unassigned"}</span>
          </div>
        </CardContent>
      </Card>

      {/* Deals & Activity Timeline */}
      {hasPermission(ctx, PERMISSIONS.AI_USE) && (
        <AiAssistantPanel
          orgSlug={orgSlug}
          aiConfigured={isAiProviderConfigured()}
          customerId={customer.id}
          missingCustomerFields={[
            ...(!customer.email ? ["email"] : []),
            ...(!customer.phone ? ["phone"] : []),
            ...(!customer.website ? ["website"] : []),
            ...(!customer.industry ? ["industry"] : []),
          ]}
        />
      )}

      {hasPermission(ctx, PERMISSIONS.ACTIVITIES_WRITE) && (
        <EntityEngagementBar orgSlug={orgSlug} customerId={customer.id} />
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Associated Deals</CardTitle>
                  <CardDescription>
                    Opportunities linked to this customer account.
                  </CardDescription>
                </div>
                <Target className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              {customer.deals.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No deals linked to this customer yet.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {customer.deals.map((deal) => (
                    <div
                      key={deal.id}
                      className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <Link
                          href={`/w/${orgSlug}/deals/${deal.id}`}
                          className="font-medium text-sm hover:text-brand hover:underline"
                        >
                          {deal.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Stage: {deal.stage.name} · {deal.probability}% prob.
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-sm">
                          {formatCurrency(Number(deal.value), deal.currency)}
                        </p>
                        <Badge variant="outline" className="text-[11px]">
                          {deal.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              {customer.notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No notes recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {customer.notes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-lg border border-border bg-muted/30 p-3.5 text-sm"
                    >
                      <p className="text-foreground whitespace-pre-wrap">
                        {note.content}
                      </p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {note.author?.name ?? "System"} ·{" "}
                        {formatDate(note.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Activity Timeline</CardTitle>
                <CardDescription>
                  Chronological history for this customer.
                </CardDescription>
              </div>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {customer.activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No activity logged yet.
              </p>
            ) : (
              <div className="space-y-4">
                {customer.activities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                    <div className="space-y-0.5">
                      <p className="font-medium leading-snug">{act.title}</p>
                      {act.description && (
                        <p className="text-xs text-muted-foreground">
                          {act.description}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground">
                        {act.actor?.name ?? "System"} ·{" "}
                        {formatDate(act.occurredAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; customerId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}

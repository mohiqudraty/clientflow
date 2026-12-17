import {
  Activity,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  Phone,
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
import { LeadDetailActions } from "@/features/leads/components/lead-detail-actions";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getLeadById } from "@/server/services/lead.service";

export const metadata: Metadata = {
  title: "Lead Details",
};

async function LeadDetailContent({
  params,
}: {
  params: Promise<{ orgSlug: string; leadId: string }>;
}) {
  const { orgSlug, leadId } = await params;
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.LEADS_READ);
  const lead = await getLeadById(ctx, leadId);

  if (!lead) {
    notFound();
  }

  const fullName = `${lead.firstName} ${lead.lastName}`;
  const estValue = lead.estimatedValue ? Number(lead.estimatedValue) : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/w/${orgSlug}/leads`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">
                {fullName}
              </h1>
              <Badge
                variant={lead.status === "CONVERTED" ? "success" : "default"}
              >
                {lead.status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {lead.jobTitle ? `${lead.jobTitle} at ` : ""}
              {lead.company ?? "Unknown Company"} · Source:{" "}
              {lead.source.replace("_", " ")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Estimated Value</p>
            <p className="text-lg font-semibold">
              {estValue !== null ? formatCurrency(estValue) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Converted Banner */}
      {lead.convertedCustomer && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              Converted to customer{" "}
              <strong>{lead.convertedCustomer.name}</strong>
              {lead.convertedAt ? ` on ${formatDate(lead.convertedAt)}` : ""}.
            </span>
          </div>
          <Link
            href={`/w/${orgSlug}/customers/${lead.convertedCustomer.id}`}
            className="font-medium underline"
          >
            View Customer
          </Link>
        </div>
      )}

      {/* Contact Strip */}
      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-3 text-sm">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{lead.email}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
            <span>{lead.phone ?? "No phone"}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
            <span>
              Owner: {lead.owner?.name ?? "Unassigned"} · Score: {lead.score}/100
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <LeadDetailActions
            orgSlug={orgSlug}
            leadId={lead.id}
            currentStatus={lead.status}
            defaultDealTitle={`${lead.company ?? fullName} — New Opportunity`}
            defaultDealValue={estValue}
            canUpdate={hasPermission(ctx, PERMISSIONS.LEADS_UPDATE)}
            canConvert={hasPermission(ctx, PERMISSIONS.LEADS_CONVERT)}
          />
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Lead Notes</CardTitle>
            </CardHeader>
            <CardContent>
              {lead.notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No notes recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {lead.notes.map((note) => (
                    <div key={note.id} className="rounded-lg border border-border bg-muted/30 p-3.5 text-sm">
                      <p className="whitespace-pre-wrap">{note.content}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {note.author?.name ?? "System"} · {formatDate(note.createdAt)}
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
                <CardTitle className="text-base">Lead Activity</CardTitle>
                <CardDescription>Captured events &amp; status updates.</CardDescription>
              </div>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {lead.activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <div className="space-y-4">
                {lead.activities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                    <div>
                      <p className="font-medium leading-snug">{act.title}</p>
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

export default function LeadDetailPage({
  params,
}: {
  params: Promise<{ orgSlug: string; leadId: string }>;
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
      <LeadDetailContent params={params} />
    </Suspense>
  );
}

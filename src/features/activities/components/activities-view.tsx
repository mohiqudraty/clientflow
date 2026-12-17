"use client";

import { Activity, Loader2, Mail, Phone, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { MANUAL_ACTIVITY_TYPES } from "@/lib/validation/engagement";
import { logActivityAction } from "@/server/actions/engagement.actions";

interface ActivityItem {
  id: string;
  type: string;
  title: string;
  description: string | null;
  actorName: string;
  occurredAt: string;
  customerId: string | null;
  customerLabel: string | null;
  dealId: string | null;
  dealTitle: string | null;
  leadId: string | null;
  leadLabel: string | null;
}

interface ActivitiesViewProps {
  orgSlug: string;
  activeType: string;
  canWrite: boolean;
  activities: ActivityItem[];
  customers: { id: string; name: string; company: string | null }[];
  deals: { id: string; title: string }[];
}

const FILTER_TYPES = [
  { key: "", label: "All Events" },
  { key: "CALL", label: "Calls" },
  { key: "EMAIL", label: "Emails" },
  { key: "MEETING", label: "Meetings" },
  { key: "DEAL_STAGE_CHANGED", label: "Stage Moves" },
  { key: "NOTE_ADDED", label: "Notes" },
  { key: "TASK_COMPLETED", label: "Tasks Done" },
];

export function ActivitiesView({
  orgSlug,
  activeType,
  canWrite,
  activities,
  customers,
  deals,
}: ActivitiesViewProps) {
  const router = useRouter();
  const [type, setType] = useState<(typeof MANUAL_ACTIVITY_TYPES)[number]>("CALL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [dealId, setDealId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await logActivityAction(orgSlug, {
      type,
      title,
      description: description || undefined,
      customerId: customerId || undefined,
      dealId: dealId || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success(`${type} logged to timeline.`);
    setTitle("");
    setDescription("");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {canWrite && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Log Communication</CardTitle>
            <CardDescription>
              Record a call, email, or meeting on your organization&apos;s unified timeline.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            <form onSubmit={handleLog} className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {MANUAL_ACTIVITY_TYPES.map((t) => (
                  <Button
                    key={t}
                    type="button"
                    size="sm"
                    variant={type === t ? "default" : "outline"}
                    onClick={() => setType(t)}
                  >
                    {t === "CALL" && <Phone className="h-3.5 w-3.5" />}
                    {t === "EMAIL" && <Mail className="h-3.5 w-3.5" />}
                    {t === "MEETING" && <Users className="h-3.5 w-3.5" />}
                    {t}
                  </Button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Summary (e.g. Pricing review call with CFO)"
                  className="sm:col-span-2"
                />
                <div className="flex gap-2">
                  <select
                    aria-label="Link customer"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="">Customer (optional)</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company ?? c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Link deal"
                    value={dealId}
                    onChange={(e) => setDealId(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="">Deal (optional)</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes or next steps..."
                />
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-brand hover:bg-brand/90 text-white shrink-0"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Logging...
                    </>
                  ) : (
                    "Log Activity"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {FILTER_TYPES.map((f) => (
          <Button
            key={f.key || "ALL"}
            type="button"
            size="sm"
            variant={activeType === f.key ? "default" : "outline"}
            onClick={() =>
              router.push(
                f.key
                  ? `/w/${orgSlug}/activities?type=${f.key}`
                  : `/w/${orgSlug}/activities`
              )
            }
          >
            {f.label}
          </Button>
        ))}
      </div>

      {/* Chronological Feed */}
      <Card>
        <CardContent className="p-5">
          {activities.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Activity className="mx-auto mb-2 h-7 w-7 opacity-40" />
              No activity events found for this filter.
            </div>
          ) : (
            <div className="space-y-5">
              {activities.map((act) => (
                <div
                  key={act.id}
                  className="flex gap-3 border-b border-border pb-4 last:border-b-0 last:pb-0"
                >
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">
                        {act.title}
                      </p>
                      <Badge variant="outline" className="text-[10px]">
                        {act.type.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    {act.description && (
                      <p className="text-xs text-muted-foreground">
                        {act.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>
                        {act.actorName} · {formatDate(act.occurredAt)}
                      </span>
                      {act.customerId && act.customerLabel && (
                        <Link
                          href={`/w/${orgSlug}/customers/${act.customerId}`}
                          className="text-brand hover:underline"
                        >
                          {act.customerLabel}
                        </Link>
                      )}
                      {act.dealId && act.dealTitle && (
                        <Link
                          href={`/w/${orgSlug}/deals/${act.dealId}`}
                          className="text-brand hover:underline"
                        >
                          {act.dealTitle}
                        </Link>
                      )}
                      {act.leadId && act.leadLabel && (
                        <Link
                          href={`/w/${orgSlug}/leads/${act.leadId}`}
                          className="text-brand hover:underline"
                        >
                          Lead: {act.leadLabel}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

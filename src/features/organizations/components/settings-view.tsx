"use client";

import { Loader2, Shield } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import { SUPPORTED_CURRENCIES } from "@/lib/validation/organization";
import { updateOrganizationSettingsAction } from "@/server/actions/settings.actions";

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Dhaka",
  "Asia/Singapore",
];

interface SettingsViewProps {
  orgSlug: string;
  canUpdate: boolean;
  canReadAudit: boolean;
  organization: {
    name: string;
    slug: string;
    currency: string;
    timezone: string;
  };
  auditLogs: {
    id: string;
    action: string;
    resourceType: string;
    actorLabel: string;
    createdAt: string;
  }[];
}

export function SettingsView({
  orgSlug,
  canUpdate,
  canReadAudit,
  organization,
  auditLogs,
}: SettingsViewProps) {
  const router = useRouter();
  const [name, setName] = useState(organization.name);
  const [currency, setCurrency] = useState(
    organization.currency as (typeof SUPPORTED_CURRENCIES)[number]
  );
  const [timezone, setTimezone] = useState(organization.timezone);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    const res = await updateOrganizationSettingsAction(orgSlug, {
      name,
      currency,
      timezone,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", message: res.message });
      toast.error(res.message);
      return;
    }

    setFeedback({ type: "success", message: "Workspace settings saved." });
    toast.success("Workspace settings saved.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          }
        >
          {feedback.message}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workspace Profile</CardTitle>
          <CardDescription>
            Organization identity, default reporting currency, and timezone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4 max-w-lg">
            <div className="space-y-1.5">
              <Label htmlFor="org-name">Organization Name</Label>
              <Input
                id="org-name"
                required
                disabled={!canUpdate}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="org-slug">Workspace Slug</Label>
              <Input
                id="org-slug"
                disabled
                value={`/w/${organization.slug}`}
                className="font-mono text-xs bg-muted"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="org-currency">Currency</Label>
                <select
                  id="org-currency"
                  disabled={!canUpdate}
                  value={currency}
                  onChange={(e) =>
                    setCurrency(
                      e.target.value as (typeof SUPPORTED_CURRENCIES)[number]
                    )
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="org-tz">Timezone</Label>
                <select
                  id="org-tz"
                  disabled={!canUpdate}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {canUpdate && (
              <Button
                type="submit"
                disabled={saving}
                className="bg-brand hover:bg-brand/90 text-white"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {canReadAudit && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Organization Audit Log
                </CardTitle>
                <CardDescription>
                  Immutable security and administrative event trail (latest 30 events).
                </CardDescription>
              </div>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No audit events recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border text-sm">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {log.action}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {log.resourceType}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {log.actorLabel} · {formatDate(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

"use client";

import {
  Archive,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDate } from "@/lib/utils";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/validation/crm";
import {
  createLeadAction,
  deleteLeadAction,
  restoreLeadAction,
} from "@/server/actions/lead.actions";

interface LeadRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string | null;
  jobTitle: string | null;
  source: string;
  status: string;
  score: number;
  estimatedValue: number | null;
  ownerName: string;
  createdAt: string;
}

interface LeadsViewProps {
  orgSlug: string;
  canCreate: boolean;
  canDelete: boolean;
  leads: LeadRow[];
  total: number;
  page: number;
  totalPages: number;
  initialSearch: string;
  initialStatus: string;
  initialSource: string;
  initialArchived: boolean;
  members: { id: string; name: string; email: string }[];
}

const LEAD_BADGE: Record<
  string,
  "default" | "secondary" | "success" | "warning" | "destructive"
> = {
  NEW: "default",
  CONTACTED: "secondary",
  QUALIFIED: "success",
  CONVERTED: "success",
  UNQUALIFIED: "destructive",
};

export function LeadsView({
  orgSlug,
  canCreate,
  canDelete,
  leads,
  total,
  page,
  totalPages,
  initialSearch,
  initialStatus,
  initialSource,
  initialArchived,
  members,
}: LeadsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(initialSearch);
  const [showModal, setShowModal] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    company: "",
    jobTitle: "",
    source: "WEBSITE" as (typeof LEAD_SOURCES)[number],
    status: "NEW" as "NEW" | "CONTACTED" | "QUALIFIED" | "UNQUALIFIED",
    score: 50,
    estimatedValue: "",
    ownerId: members[0]?.id ?? "",
  });

  const navigateWithParams = (next: {
    search?: string;
    status?: string;
    source?: string;
    archived?: boolean;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const s = next.search !== undefined ? next.search : search;
    const st = next.status !== undefined ? next.status : initialStatus;
    const src = next.source !== undefined ? next.source : initialSource;
    const arch = next.archived !== undefined ? next.archived : initialArchived;
    const p = next.page ?? 1;
    if (s.trim()) params.set("search", s.trim());
    if (st) params.set("status", st);
    if (src) params.set("source", src);
    if (arch) params.set("archived", "1");
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    router.push(`/w/${orgSlug}/leads${qs ? `?${qs}` : ""}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await createLeadAction(orgSlug, {
      ...form,
      score: Number(form.score),
      estimatedValue: form.estimatedValue === "" ? "" : Number(form.estimatedValue),
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      toast.error(result.message);
      return;
    }

    toast.success(`Lead "${form.firstName} ${form.lastName}" captured.`);
    setShowModal(false);
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      company: "",
      jobTitle: "",
      source: "WEBSITE",
      status: "NEW",
      score: 50,
      estimatedValue: "",
      ownerId: members[0]?.id ?? "",
    });
    router.refresh();
  };

  const confirmArchive = () => {
    if (!archiveTarget) return;
    const target = archiveTarget;
    startTransition(async () => {
      const res = await deleteLeadAction(orgSlug, target.id);
      setArchiveTarget(null);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(`Archived lead "${target.name}". View in Archived tab anytime.`);
      router.refresh();
    });
  };

  const handleRestore = (leadId: string, fullName: string) => {
    startTransition(async () => {
      const res = await restoreLeadAction(orgSlug, leadId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(`Restored lead "${fullName}".`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateWithParams({ search, page: 1 });
            }}
            className="relative w-full sm:flex-1 sm:max-w-sm"
          >
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lead name, company, email..."
              className="pl-9"
            />
          </form>

          <select
            aria-label="Filter by status"
            value={initialStatus}
            onChange={(e) =>
              navigateWithParams({ status: e.target.value, page: 1 })
            }
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source"
            value={initialSource}
            onChange={(e) =>
              navigateWithParams({ source: e.target.value, page: 1 })
            }
            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src.replace("_", " ")}
              </option>
            ))}
          </select>

          <Button
            type="button"
            size="sm"
            variant={initialArchived ? "default" : "outline"}
            onClick={() =>
              navigateWithParams({ archived: !initialArchived, page: 1 })
            }
          >
            <Archive className="h-3.5 w-3.5" />
            Archived
          </Button>
        </div>

        {canCreate && (
          <Button
            type="button"
            onClick={() => {
              setError(null);
              setShowModal(true);
            }}
            className="bg-brand hover:bg-brand/90 text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Lead
          </Button>
        )}
      </div>

      {/* Leads Table */}
      <Card>
        <CardContent className="p-0">
          {leads.length === 0 ? (
            <div className="p-12 text-center">
              <Target className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium">No leads found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Capture an inbound or outbound lead to begin qualification.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Lead</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Est. Value</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Captured</th>
                    {canDelete && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {leads.map((lead) => {
                    const fullName = `${lead.firstName} ${lead.lastName}`;
                    return (
                      <tr
                        key={lead.id}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/w/${orgSlug}/leads/${lead.id}`}
                            className="font-medium text-foreground hover:text-brand hover:underline"
                          >
                            {fullName}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {lead.email}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p>{lead.company ?? "—"}</p>
                          {lead.jobTitle && (
                            <p className="text-xs text-muted-foreground">
                              {lead.jobTitle}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {lead.source.replace("_", " ")}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={LEAD_BADGE[lead.status] ?? "secondary"}
                          >
                            {lead.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-secondary">
                              <div
                                className="h-full rounded-full bg-brand"
                                style={{ width: `${lead.score}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium">
                              {lead.score}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {lead.estimatedValue !== null
                            ? formatCurrency(lead.estimatedValue)
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {lead.ownerName}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatDate(lead.createdAt)}
                        </td>
                        {canDelete && (
                          <td className="px-4 py-3 text-right">
                            {initialArchived ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleRestore(lead.id, fullName)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={isPending}
                                onClick={() =>
                                  setArchiveTarget({
                                    id: lead.id,
                                    name: fullName,
                                  })
                                }
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                title="Archive lead"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {leads.length} of {total} lead{total === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => navigateWithParams({ page: page - 1 })}
          >
            Previous
          </Button>
          <span>
            Page {page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => navigateWithParams({ page: page + 1 })}
          >
            Next
          </Button>
        </div>
      </div>

      {/* Create Lead Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Capture New Lead</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowModal(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="lead-first">First Name *</Label>
                  <Input
                    id="lead-first"
                    required
                    value={form.firstName}
                    onChange={(e) =>
                      setForm({ ...form, firstName: e.target.value })
                    }
                    placeholder="Marcus"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-last">Last Name *</Label>
                  <Input
                    id="lead-last"
                    required
                    value={form.lastName}
                    onChange={(e) =>
                      setForm({ ...form, lastName: e.target.value })
                    }
                    placeholder="Chen"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="lead-email">Email *</Label>
                  <Input
                    id="lead-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="marcus@vertexpay.io"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-company">Company</Label>
                  <Input
                    id="lead-company"
                    value={form.company}
                    onChange={(e) =>
                      setForm({ ...form, company: e.target.value })
                    }
                    placeholder="VertexPay"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="lead-title">Job Title</Label>
                  <Input
                    id="lead-title"
                    value={form.jobTitle}
                    onChange={(e) =>
                      setForm({ ...form, jobTitle: e.target.value })
                    }
                    placeholder="VP of Revenue"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lead-value">Est. Deal Value ($)</Label>
                  <Input
                    id="lead-value"
                    type="number"
                    min="0"
                    value={form.estimatedValue}
                    onChange={(e) =>
                      setForm({ ...form, estimatedValue: e.target.value })
                    }
                    placeholder="35000"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="lead-source">Source</Label>
                  <select
                    id="lead-source"
                    value={form.source}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        source: e.target.value as (typeof LEAD_SOURCES)[number],
                      })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    {LEAD_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="lead-score">Score (0-100)</Label>
                  <Input
                    id="lead-score"
                    type="number"
                    min="0"
                    max="100"
                    value={form.score}
                    onChange={(e) =>
                      setForm({ ...form, score: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="lead-owner">Owner</Label>
                  <select
                    id="lead-owner"
                    value={form.ownerId}
                    onChange={(e) =>
                      setForm({ ...form, ownerId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-brand hover:bg-brand/90 text-white"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Create Lead"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={archiveTarget !== null}
        title="Archive lead?"
        description={`"${archiveTarget?.name ?? ""}" will be moved to the Archived tab. You can restore it anytime.`}
        confirmLabel="Archive Lead"
        loading={isPending}
        onConfirm={confirmArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </div>
  );
}

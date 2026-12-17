"use client";

import {
  Archive,
  Building2,
  Loader2,
  Plus,
  RotateCcw,
  Search,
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
import { formatDate } from "@/lib/utils";
import { CUSTOMER_STATUSES } from "@/lib/validation/crm";
import {
  createCustomerAction,
  deleteCustomerAction,
  restoreCustomerAction,
} from "@/server/actions/customer.actions";

interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  industry: string | null;
  status: string;
  tags: string[];
  ownerName: string;
  dealCount: number;
  createdAt: string;
}

interface CustomersViewProps {
  orgSlug: string;
  canCreate: boolean;
  canDelete: boolean;
  customers: CustomerRow[];
  total: number;
  page: number;
  totalPages: number;
  initialSearch: string;
  initialStatus: string;
  initialArchived: boolean;
  members: { id: string; name: string; email: string }[];
}

const STATUS_BADGE: Record<
  string,
  "success" | "default" | "secondary" | "destructive"
> = {
  VIP: "default",
  ACTIVE: "success",
  INACTIVE: "secondary",
  CHURNED: "destructive",
};

export function CustomersView({
  orgSlug,
  canCreate,
  canDelete,
  customers,
  total,
  page,
  totalPages,
  initialSearch,
  initialStatus,
  initialArchived,
  members,
}: CustomersViewProps) {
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
    name: "",
    email: "",
    phone: "",
    company: "",
    website: "",
    industry: "",
    status: "ACTIVE" as (typeof CUSTOMER_STATUSES)[number],
    ownerId: members[0]?.id ?? "",
    tagsInput: "",
  });

  const navigateWithParams = (next: {
    search?: string;
    status?: string;
    archived?: boolean;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const s = next.search !== undefined ? next.search : search;
    const st = next.status !== undefined ? next.status : initialStatus;
    const arch = next.archived !== undefined ? next.archived : initialArchived;
    const p = next.page ?? 1;
    if (s.trim()) params.set("search", s.trim());
    if (st) params.set("status", st);
    if (arch) params.set("archived", "1");
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    router.push(`/w/${orgSlug}/customers${qs ? `?${qs}` : ""}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await createCustomerAction(orgSlug, form);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      toast.error(result.message);
      return;
    }

    toast.success(`Customer "${form.name}" created.`);
    setShowModal(false);
    setForm({
      name: "",
      email: "",
      phone: "",
      company: "",
      website: "",
      industry: "",
      status: "ACTIVE",
      ownerId: members[0]?.id ?? "",
      tagsInput: "",
    });
    router.refresh();
  };

  const confirmArchive = () => {
    if (!archiveTarget) return;
    const target = archiveTarget;
    startTransition(async () => {
      const res = await deleteCustomerAction(orgSlug, target.id);
      setArchiveTarget(null);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(`Archived customer "${target.name}". View in Archived tab anytime.`);
      router.refresh();
    });
  };

  const handleRestore = (customerId: string, name: string) => {
    startTransition(async () => {
      const res = await restoreCustomerAction(orgSlug, customerId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(`Restored customer "${name}".`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              placeholder="Search name, company, email..."
              className="pl-9"
            />
          </form>

          <div className="flex flex-wrap gap-1">
            {["", ...CUSTOMER_STATUSES].map((status) => (
              <Button
                key={status || "ALL"}
                type="button"
                size="sm"
                variant={
                  !initialArchived && initialStatus === status
                    ? "default"
                    : "outline"
                }
                onClick={() =>
                  navigateWithParams({ status, archived: false, page: 1 })
                }
              >
                {status || "All"}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant={initialArchived ? "default" : "outline"}
              onClick={() =>
                navigateWithParams({
                  status: "",
                  archived: !initialArchived,
                  page: 1,
                })
              }
            >
              <Archive className="h-3.5 w-3.5" />
              Archived
            </Button>
          </div>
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
            New Customer
          </Button>
        )}
      </div>

      {/* Customers Table */}
      <Card>
        <CardContent className="p-0">
          {customers.length === 0 ? (
            <div className="p-12 text-center">
              <Building2 className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium">No customers found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try clearing filters or create your first customer record.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Company &amp; Industry</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Deals</th>
                    <th className="px-4 py-3">Added</th>
                    {canDelete && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/w/${orgSlug}/customers/${customer.id}`}
                          className="font-medium text-foreground hover:text-brand hover:underline"
                        >
                          {customer.name}
                        </Link>
                        {customer.email && (
                          <p className="text-xs text-muted-foreground">
                            {customer.email}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-foreground">
                          {customer.company ?? "—"}
                        </p>
                        {customer.industry && (
                          <p className="text-xs text-muted-foreground">
                            {customer.industry}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={STATUS_BADGE[customer.status] ?? "secondary"}
                        >
                          {customer.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {customer.ownerName}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {customer.dealCount}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDate(customer.createdAt)}
                      </td>
                      {canDelete && (
                        <td className="px-4 py-3 text-right">
                          {initialArchived ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                handleRestore(customer.id, customer.name)
                              }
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
                                  id: customer.id,
                                  name: customer.name,
                                })
                              }
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              title="Archive customer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {customers.length} of {total} customer{total === 1 ? "" : "s"}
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

      {/* Create Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">New Customer</h2>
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
                  <Label htmlFor="cust-name">Contact Name *</Label>
                  <Input
                    id="cust-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Clara Jensen"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-company">Company</Label>
                  <Input
                    id="cust-company"
                    value={form.company}
                    onChange={(e) =>
                      setForm({ ...form, company: e.target.value })
                    }
                    placeholder="Helios Cloud"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="cust-email">Email</Label>
                  <Input
                    id="cust-email"
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="clara@helios.io"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-phone">Phone</Label>
                  <Input
                    id="cust-phone"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="+1-415-555-0142"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="cust-industry">Industry</Label>
                  <Input
                    id="cust-industry"
                    value={form.industry}
                    onChange={(e) =>
                      setForm({ ...form, industry: e.target.value })
                    }
                    placeholder="Cloud Infrastructure"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-website">Website</Label>
                  <Input
                    id="cust-website"
                    value={form.website}
                    onChange={(e) =>
                      setForm({ ...form, website: e.target.value })
                    }
                    placeholder="https://helios.io"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="cust-status">Status</Label>
                  <select
                    id="cust-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as (typeof CUSTOMER_STATUSES)[number],
                      })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {CUSTOMER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-owner">Account Owner</Label>
                  <select
                    id="cust-owner"
                    value={form.ownerId}
                    onChange={(e) =>
                      setForm({ ...form, ownerId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="cust-tags">Tags (comma separated)</Label>
                <Input
                  id="cust-tags"
                  value={form.tagsInput}
                  onChange={(e) =>
                    setForm({ ...form, tagsInput: e.target.value })
                  }
                  placeholder="enterprise, annual, expansion"
                />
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
                    "Create Customer"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={archiveTarget !== null}
        title="Archive customer?"
        description={`"${archiveTarget?.name ?? ""}" will be moved to the Archived tab. You can restore it at any time without losing deal history.`}
        confirmLabel="Archive Customer"
        loading={isPending}
        onConfirm={confirmArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </div>
  );
}

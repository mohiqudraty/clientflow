"use client";

import {
  AlertTriangle,
  GripVertical,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCurrency, getInitials } from "@/lib/utils";
import {
  createDealAction,
  moveDealStageAction,
} from "@/server/actions/deal.actions";

export interface KanbanStage {
  id: string;
  name: string;
  position: number;
  defaultProbability: number;
  color: string;
  isWon: boolean;
  isLost: boolean;
}

export interface KanbanDeal {
  id: string;
  title: string;
  value: number;
  currency: string;
  stageId: string;
  status: string;
  probability: number;
  customerId: string | null;
  customerLabel: string;
  ownerName: string;
  expectedCloseDate: string | null;
  lastActivityAt: string;
  isStale: boolean;
}

interface KanbanBoardProps {
  orgSlug: string;
  currency: string;
  pipelineId: string;
  stages: KanbanStage[];
  initialDeals: KanbanDeal[];
  customers: { id: string; name: string; company: string | null }[];
  members: { id: string; name: string }[];
  canCreate: boolean;
  canUpdate: boolean;
}

export function KanbanBoard({
  orgSlug,
  currency,
  pipelineId,
  stages,
  initialDeals,
  customers,
  members,
  canCreate,
  canUpdate,
}: KanbanBoardProps) {
  const router = useRouter();
  const [deals, moveOptimistically] = useOptimistic(
    initialDeals,
    (currentDeals, { dealId, stage }: { dealId: string; stage: KanbanStage }) =>
      currentDeals.map((deal) =>
        deal.id === dealId
          ? {
              ...deal,
              stageId: stage.id,
              probability: stage.defaultProbability,
              status: stage.isWon ? "WON" : stage.isLost ? "LOST" : "OPEN",
              isStale: false,
            }
          : deal
      )
  );
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    value: "",
    stageId: stages[0]?.id ?? "",
    customerId: "",
    ownerId: members[0]?.id ?? "",
    expectedCloseDate: "",
  });

  const handleMoveDeal = (dealId: string, targetStageId: string) => {
    if (!canUpdate) return;
    const current = deals.find((d) => d.id === dealId);
    const targetStage = stages.find((s) => s.id === targetStageId);
    if (!current || !targetStage || current.stageId === targetStageId) return;

    setBoardError(null);
    startTransition(async () => {
      moveOptimistically({ dealId, stage: targetStage });
      const res = await moveDealStageAction(orgSlug, {
        dealId,
        stageId: targetStageId,
      });

      if (!res.ok) {
        setBoardError(res.message);
        toast.error(res.message);
        return;
      }

      toast.success(`Moved "${current.title}" to ${targetStage.name}.`);
      router.refresh();
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBoardError(null);
    setSubmitting(true);

    const res = await createDealAction(orgSlug, {
      title: form.title,
      value: Number(form.value || 0),
      pipelineId,
      stageId: form.stageId,
      customerId: form.customerId || undefined,
      ownerId: form.ownerId || undefined,
      expectedCloseDate: form.expectedCloseDate || undefined,
    });

    setSubmitting(false);

    if (!res.ok) {
      setBoardError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success(`Deal "${form.title}" created.`);
    setShowModal(false);
    setForm({
      title: "",
      value: "",
      stageId: stages[0]?.id ?? "",
      customerId: "",
      ownerId: members[0]?.id ?? "",
      expectedCloseDate: "",
    });
    router.refresh();
  };

  const openDeals = deals.filter((d) => d.status === "OPEN");
  const totalOpenValue = openDeals.reduce((sum, d) => sum + d.value, 0);
  const weightedForecast = openDeals.reduce(
    (sum, d) => sum + d.value * (d.probability / 100),
    0
  );

  return (
    <div className="space-y-5">
      {/* Pipeline Summary Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-muted-foreground block">
              Open Pipeline
            </span>
            <span className="font-semibold text-base tabular-nums">
              {formatCurrency(totalOpenValue, currency)}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              Weighted Forecast
            </span>
            <span className="font-semibold text-base text-brand tabular-nums">
              {formatCurrency(weightedForecast, currency)}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted-foreground block">
              Active Deals
            </span>
            <span className="font-semibold text-base tabular-nums">{openDeals.length}</span>
          </div>
        </div>

        {canCreate && (
          <Button
            type="button"
            onClick={() => {
              setBoardError(null);
              setShowModal(true);
            }}
            className="bg-brand hover:bg-brand/90 text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Deal
          </Button>
        )}
      </div>

      {boardError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {boardError}
        </div>
      )}

      {/* Horizontal Kanban Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
        {stages.map((stage) => {
          const stageDeals = deals.filter((d) => d.stageId === stage.id);
          const stageTotal = stageDeals.reduce((sum, d) => sum + d.value, 0);
          const isDropTarget = dragOverStageId === stage.id;

          return (
            <div
              key={stage.id}
              onDragOver={(e) => {
                if (!canUpdate) return;
                e.preventDefault();
                setDragOverStageId(stage.id);
              }}
              onDragLeave={() => setDragOverStageId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverStageId(null);
                const dealId =
                  e.dataTransfer.getData("text/plain") || draggedDealId;
                setDraggedDealId(null);
                if (dealId) {
                  handleMoveDeal(dealId, stage.id);
                }
              }}
              className={cn(
                "flex w-72 shrink-0 snap-start flex-col rounded-xl border bg-muted/40 transition-colors",
                isDropTarget
                  ? "border-brand bg-indigo-50/40 ring-2 ring-brand/20"
                  : "border-border"
              )}
            >
              {/* Stage Header */}
              <div className="border-b border-border p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: stage.color }}
                    />
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {stage.name}
                    </h3>
                  </div>
                  <Badge variant="secondary" className="text-[11px]">
                    {stageDeals.length}
                  </Badge>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{formatCurrency(stageTotal, currency)}</span>
                  <span>{stage.defaultProbability}% prob.</span>
                </div>
              </div>

              {/* Cards List */}
              <div className="flex-1 space-y-2.5 p-2.5 min-h-[220px]">
                {stageDeals.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
                    Drop deal here
                  </div>
                ) : (
                  stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable={canUpdate}
                      onDragStart={(e) => {
                        setDraggedDealId(deal.id);
                        e.dataTransfer.setData("text/plain", deal.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggedDealId(null);
                        setDragOverStageId(null);
                      }}
                      className={cn(
                        "rounded-lg border border-border bg-card p-3.5 shadow-xs transition-shadow hover:shadow-md",
                        canUpdate && "cursor-grab active:cursor-grabbing",
                        draggedDealId === deal.id && "opacity-50"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/w/${orgSlug}/deals/${deal.id}`}
                          className="text-sm font-medium text-foreground hover:text-brand hover:underline leading-snug"
                        >
                          {deal.title}
                        </Link>
                        {canUpdate && (
                          <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                        )}
                      </div>

                      <p className="mt-1 text-xs text-muted-foreground truncate">
                        {deal.customerLabel}
                      </p>

                      {deal.isStale && (
                        <div className="mt-2">
                          <Badge variant="warning" className="gap-1 text-[10px]">
                            <AlertTriangle className="h-3 w-3" />
                            Inactive 14d+
                          </Badge>
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5">
                        <span className="text-sm font-semibold text-foreground">
                          {formatCurrency(deal.value, deal.currency)}
                        </span>
                        <span
                          title={deal.ownerName}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-accent-foreground"
                        >
                          {getInitials(deal.ownerName)}
                        </span>
                      </div>

                      {canUpdate && (
                        <div className="mt-2">
                          <select
                            aria-label={`Move ${deal.title} to stage`}
                            value={deal.stageId}
                            onChange={(e) =>
                              handleMoveDeal(deal.id, e.target.value)
                            }
                            className="h-7 w-full rounded border border-input bg-background px-2 text-[11px] text-muted-foreground"
                          >
                            {stages.map((s) => (
                              <option key={s.id} value={s.id}>
                                Move to: {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Deal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">New Deal</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowModal(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="deal-title">Deal Title *</Label>
                <Input
                  id="deal-title"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Acme — Annual Enterprise License"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="deal-value">Value ({currency}) *</Label>
                  <Input
                    id="deal-value"
                    type="number"
                    min="0"
                    required
                    value={form.value}
                    onChange={(e) =>
                      setForm({ ...form, value: e.target.value })
                    }
                    placeholder="45000"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="deal-stage">Stage</Label>
                  <select
                    id="deal-stage"
                    value={form.stageId}
                    onChange={(e) =>
                      setForm({ ...form, stageId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.defaultProbability}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="deal-customer">Customer</Label>
                  <select
                    id="deal-customer"
                    value={form.customerId}
                    onChange={(e) =>
                      setForm({ ...form, customerId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">No customer linked</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company ? `${c.company} (${c.name})` : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="deal-owner">Owner</Label>
                  <select
                    id="deal-owner"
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
                <Label htmlFor="deal-close">Expected Close Date</Label>
                <Input
                  id="deal-close"
                  type="date"
                  value={form.expectedCloseDate}
                  onChange={(e) =>
                    setForm({ ...form, expectedCloseDate: e.target.value })
                  }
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
                      Creating...
                    </>
                  ) : (
                    "Create Deal"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

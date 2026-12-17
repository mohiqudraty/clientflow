"use client";

import {
  ArrowRight,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Power,
  RotateCcw,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import {
  CONDITION_FIELDS,
  CONDITION_OPERATORS,
  WORKFLOW_EVENTS,
  type WorkflowActionConfig,
} from "@/lib/validation/workflow";
import {
  createWorkflowAction,
  deleteWorkflowAction,
  retryExecutionAction,
  toggleWorkflowAction,
} from "@/server/actions/workflow.actions";

interface WorkflowItem {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  eventType: string;
  conditions: {
    operator: "AND" | "OR";
    rules: { field: string; operator: string; value: unknown }[];
  };
  actions: { type: string; config: Record<string, unknown> }[];
  executionCount: number;
  createdAt: string;
}

interface ExecutionItem {
  id: string;
  workflowName: string;
  triggerEvent: string;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  errorMessage: string | null;
  stepResults: { actionType: string; status: string; detail: string }[];
  createdAt: string;
}

interface WorkflowsViewProps {
  orgSlug: string;
  plan: string;
  workflowLimit: number;
  canWrite: boolean;
  canDelete: boolean;
  workflows: WorkflowItem[];
  executions: ExecutionItem[];
  members: { id: string; name: string; email: string }[];
}

const EXEC_BADGE: Record<
  string,
  "success" | "warning" | "destructive" | "secondary"
> = {
  SUCCESS: "success",
  RETRYING: "warning",
  FAILED: "destructive",
  RUNNING: "secondary",
  PENDING: "secondary",
};

interface DraftCondition {
  field: string;
  operator: (typeof CONDITION_OPERATORS)[number];
  value: string;
}

export function WorkflowsView({
  orgSlug,
  plan,
  workflowLimit,
  canWrite,
  canDelete,
  workflows,
  executions,
  members,
}: WorkflowsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showBuilder, setShowBuilder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultUserId = members[0]?.id ?? "";

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] =
    useState<(typeof WORKFLOW_EVENTS)[number]>("LEAD_CREATED");
  const [condOperator, setCondOperator] = useState<"AND" | "OR">("AND");
  const [rules, setRules] = useState<DraftCondition[]>([
    { field: "lead.source", operator: "equals", value: "WEBSITE" },
  ]);
  const [actions, setActions] = useState<WorkflowActionConfig[]>([
    {
      type: "CREATE_TASK",
      config: {
        title: "Follow up with new lead",
        priority: "HIGH",
        dueInHours: 24,
        assigneeId: defaultUserId,
      },
    },
  ]);

  const addCondition = () => {
    setRules((prev) => [
      ...prev,
      { field: "lead.status", operator: "equals", value: "NEW" },
    ]);
  };

  const removeCondition = (index: number) => {
    setRules((prev) => prev.filter((_, i) => i !== index));
  };

  const addAction = (type: WorkflowActionConfig["type"]) => {
    if (type === "ASSIGN_OWNER") {
      setActions((prev) => [
        ...prev,
        { type: "ASSIGN_OWNER", config: { userId: defaultUserId } },
      ]);
    } else if (type === "CREATE_TASK") {
      setActions((prev) => [
        ...prev,
        {
          type: "CREATE_TASK",
          config: {
            title: "Automated follow-up task",
            priority: "MEDIUM",
            dueInHours: 24,
            assigneeId: defaultUserId,
          },
        },
      ]);
    } else if (type === "SEND_NOTIFICATION") {
      setActions((prev) => [
        ...prev,
        {
          type: "SEND_NOTIFICATION",
          config: {
            userId: defaultUserId,
            title: "Workflow alert",
            body: "A CRM event matched your automation rule.",
          },
        },
      ]);
    } else if (type === "SEND_EMAIL") {
      setActions((prev) => [
        ...prev,
        {
          type: "SEND_EMAIL",
          config: {
            to: members[0]?.email ?? "team@company.com",
            subject: "ClientFlow Automation Alert",
            body: "A matching CRM event triggered this workflow.",
          },
        },
      ]);
    } else {
      setActions((prev) => [
        ...prev,
        {
          type: "ADD_NOTE",
          config: { content: "Automated workflow executed on this record." },
        },
      ]);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await createWorkflowAction(orgSlug, {
      name,
      description: description || undefined,
      isActive: true,
      eventType,
      conditions: {
        operator: condOperator,
        rules: rules.filter((r) => r.value.trim() !== ""),
      },
      actions,
    });

    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success(`Workflow "${name}" created.`);
    setShowBuilder(false);
    setName("");
    setDescription("");
    router.refresh();
  };

  const handleToggle = (workflowId: string, nextActive: boolean) => {
    startTransition(async () => {
      const res = await toggleWorkflowAction(orgSlug, workflowId, nextActive);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(nextActive ? "Workflow enabled." : "Workflow paused.");
      router.refresh();
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      const res = await deleteWorkflowAction(orgSlug, target.id);
      setDeleteTarget(null);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(`Deleted workflow "${target.name}".`);
      router.refresh();
    });
  };

  const handleRetry = (executionId: string) => {
    startTransition(async () => {
      const res = await retryExecutionAction(orgSlug, executionId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success("Workflow execution retried.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-sm">
          <Badge variant="secondary">
            {workflows.length} / {workflowLimit} workflows ({plan})
          </Badge>
          <span className="text-xs text-muted-foreground">
            Safe declarative JSON rules · Zero arbitrary code execution
          </span>
        </div>

        {canWrite && (
          <Button
            type="button"
            onClick={() => {
              setError(null);
              setShowBuilder(true);
            }}
            disabled={workflows.length >= workflowLimit}
            className="bg-brand hover:bg-brand/90 text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Workflow
          </Button>
        )}
      </div>

      {/* Visual Workflow Rule Cards */}
      <div className="grid gap-4">
        {workflows.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <GitBranch className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium">No workflows yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create your first automation rule to route leads or trigger follow-up tasks.
              </p>
            </CardContent>
          </Card>
        ) : (
          workflows.map((wf) => (
            <Card key={wf.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{wf.name}</CardTitle>
                      <Badge variant={wf.isActive ? "success" : "secondary"}>
                        {wf.isActive ? "Active" : "Paused"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {wf.executionCount} run{wf.executionCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    {wf.description && (
                      <CardDescription className="mt-1">
                        {wf.description}
                      </CardDescription>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canWrite && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleToggle(wf.id, !wf.isActive)}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {wf.isActive ? "Pause" : "Enable"}
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() =>
                          setDeleteTarget({ id: wf.id, name: wf.name })
                        }
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              {/* Visual Flow Nodes: WHEN -> IF -> THEN */}
              <CardContent>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-medium text-indigo-800">
                    <Zap className="h-3.5 w-3.5" />
                    WHEN {wf.eventType.replace(/_/g, " ")}
                  </div>

                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />

                  <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-foreground break-words">
                    {wf.conditions?.rules?.length > 0 ? (
                      <span>
                        IF{" "}
                        {wf.conditions.rules
                          .map((r) => `${r.field} ${r.operator} ${String(r.value)}`)
                          .join(` ${wf.conditions.operator} `)}
                      </span>
                    ) : (
                      <span>IF Always</span>
                    )}
                  </div>

                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />

                  <div className="flex flex-wrap gap-1.5">
                    {wf.actions.map((act, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800"
                      >
                        <Play className="h-3 w-3" />
                        {act.type.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Execution History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Execution History</CardTitle>
          <CardDescription>
            Recent workflow runs, step results, error capture, and manual retry controls.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {executions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No executions recorded yet. Create a matching Lead or Deal to trigger an active workflow!
            </p>
          ) : (
            <div className="divide-y divide-border">
              {executions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {ex.workflowName}
                      </span>
                      <Badge variant={EXEC_BADGE[ex.status] ?? "secondary"}>
                        {ex.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">
                        {ex.triggerEvent}
                      </span>
                    </div>
                    {ex.stepResults.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {ex.stepResults.map((s) => s.detail).join(" · ")}
                      </p>
                    )}
                    {ex.errorMessage && (
                      <p className="text-xs text-destructive">
                        Error: {ex.errorMessage}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      Attempt {ex.attemptCount}/{ex.maxAttempts} ·{" "}
                      {formatDate(ex.createdAt)}
                    </p>
                  </div>

                  {canWrite &&
                    (ex.status === "FAILED" || ex.status === "RETRYING") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleRetry(ex.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Retry
                      </Button>
                    )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Visual Workflow Builder Modal */}
      {showBuilder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-border bg-card p-6 shadow-xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Visual Workflow Builder
                </h2>
                <p className="text-xs text-muted-foreground">
                  Configure a trigger, conditional rules, and automated actions.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowBuilder(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-5">
              {/* Name & Description */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="wf-name">Workflow Name *</Label>
                  <Input
                    id="wf-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="High-Value Deal Alert"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wf-desc">Description</Label>
                  <Input
                    id="wf-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional summary"
                  />
                </div>
              </div>

              {/* Step 1: Trigger */}
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-4 space-y-2">
                <Label htmlFor="wf-trigger" className="text-indigo-900">
                  1. WHEN (Event Trigger)
                </Label>
                <select
                  id="wf-trigger"
                  value={eventType}
                  onChange={(e) =>
                    setEventType(
                      e.target.value as (typeof WORKFLOW_EVENTS)[number]
                    )
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {WORKFLOW_EVENTS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: Conditions */}
              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label>2. IF (Conditions)</Label>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Condition combinator"
                      value={condOperator}
                      onChange={(e) =>
                        setCondOperator(e.target.value as "AND" | "OR")
                      }
                      className="h-7 rounded border border-input bg-background px-2 text-xs"
                    >
                      <option value="AND">Match ALL (AND)</option>
                      <option value="OR">Match ANY (OR)</option>
                    </select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={addCondition}
                    >
                      + Rule
                    </Button>
                  </div>
                </div>

                {rules.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No conditions — runs on every matching trigger event.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {rules.map((rule, idx) => (
                      <div key={idx} className="flex flex-wrap gap-2 items-center">
                        <select
                          value={rule.field}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, field: e.target.value } : r
                              )
                            )
                          }
                          className="h-8 flex-1 min-w-[140px] rounded border border-input bg-background px-2 text-xs"
                        >
                          {CONDITION_FIELDS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={rule.operator}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      operator: e.target
                                        .value as (typeof CONDITION_OPERATORS)[number],
                                    }
                                  : r
                              )
                            )
                          }
                          className="h-8 w-28 rounded border border-input bg-background px-2 text-xs"
                        >
                          {CONDITION_OPERATORS.map((op) => (
                            <option key={op} value={op}>
                              {op}
                            </option>
                          ))}
                        </select>

                        <Input
                          value={rule.value}
                          onChange={(e) =>
                            setRules((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, value: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Value (e.g. WEBSITE)"
                          className="h-8 flex-1 min-w-[120px] text-xs"
                        />

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => removeCondition(idx)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 3: Actions */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-emerald-950">
                    3. THEN (Sequential Actions)
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addAction("ASSIGN_OWNER")}
                    >
                      + Assign
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addAction("CREATE_TASK")}
                    >
                      + Task
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addAction("SEND_NOTIFICATION")}
                    >
                      + Notify
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addAction("SEND_EMAIL")}
                    >
                      + Email
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => addAction("ADD_NOTE")}
                    >
                      + Note
                    </Button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {actions.map((act, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="outline">
                          {idx + 1}. {act.type.replace(/_/g, " ")}
                        </Badge>
                        {actions.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() =>
                              setActions((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      {act.type === "ASSIGN_OWNER" && (
                        <select
                          value={act.config.userId}
                          onChange={(e) =>
                            setActions((prev) =>
                              prev.map((a, i) =>
                                i === idx
                                  ? {
                                      type: "ASSIGN_OWNER",
                                      config: { userId: e.target.value },
                                    }
                                  : a
                              )
                            )
                          }
                          className="h-8 w-full rounded border border-input bg-background px-2 text-xs"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              Assign to: {m.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {act.type === "CREATE_TASK" && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input
                            value={act.config.title}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "CREATE_TASK"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          title: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            placeholder="Task title"
                            className="h-8 text-xs"
                          />
                          <select
                            value={act.config.assigneeId ?? ""}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "CREATE_TASK"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          assigneeId: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            className="h-8 rounded border border-input bg-background px-2 text-xs"
                          >
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                Assignee: {m.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {act.type === "SEND_NOTIFICATION" && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <select
                            value={act.config.userId}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "SEND_NOTIFICATION"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          userId: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            className="h-8 rounded border border-input bg-background px-2 text-xs"
                          >
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                Notify: {m.name}
                              </option>
                            ))}
                          </select>
                          <Input
                            value={act.config.title}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "SEND_NOTIFICATION"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          title: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            placeholder="Notification title"
                            className="h-8 text-xs"
                          />
                        </div>
                      )}

                      {act.type === "SEND_EMAIL" && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input
                            type="email"
                            value={act.config.to}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "SEND_EMAIL"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          to: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            placeholder="Recipient email"
                            className="h-8 text-xs"
                          />
                          <Input
                            value={act.config.subject}
                            onChange={(e) =>
                              setActions((prev) =>
                                prev.map((a, i) =>
                                  i === idx && a.type === "SEND_EMAIL"
                                    ? {
                                        ...a,
                                        config: {
                                          ...a.config,
                                          subject: e.target.value,
                                        },
                                      }
                                    : a
                                )
                              )
                            }
                            placeholder="Email subject"
                            className="h-8 text-xs"
                          />
                        </div>
                      )}

                      {act.type === "ADD_NOTE" && (
                        <Input
                          value={act.config.content}
                          onChange={(e) =>
                            setActions((prev) =>
                              prev.map((a, i) =>
                                i === idx && a.type === "ADD_NOTE"
                                  ? {
                                      ...a,
                                      config: { content: e.target.value },
                                    }
                                  : a
                              )
                            )
                          }
                          placeholder="Automated note content"
                          className="h-8 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowBuilder(false)}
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
                    "Create Workflow"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete workflow?"
        description={`"${deleteTarget?.name ?? ""}" and its trigger rules will be permanently removed.`}
        confirmLabel="Delete Workflow"
        loading={isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

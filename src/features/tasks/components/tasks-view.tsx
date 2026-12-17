"use client";

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatDate } from "@/lib/utils";
import { TASK_PRIORITIES } from "@/lib/validation/engagement";
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskStatusAction,
} from "@/server/actions/engagement.actions";

interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  isOverdue: boolean;
  assigneeName: string;
  customerId: string | null;
  customerLabel: string | null;
  dealId: string | null;
  dealTitle: string | null;
  leadId: string | null;
  leadLabel: string | null;
}

interface TasksViewProps {
  orgSlug: string;
  activeFilter: string;
  canWrite: boolean;
  tasks: TaskItem[];
  members: { id: string; name: string }[];
  customers: { id: string; name: string; company: string | null }[];
  deals: { id: string; title: string }[];
}

const PRIORITY_BADGE: Record<
  string,
  "destructive" | "warning" | "default" | "secondary"
> = {
  URGENT: "destructive",
  HIGH: "warning",
  MEDIUM: "default",
  LOW: "secondary",
};

const FILTERS = [
  { key: "all", label: "All Tasks" },
  { key: "mine", label: "My Open Tasks" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

export function TasksView({
  orgSlug,
  activeFilter,
  canWrite,
  tasks,
  members,
  customers,
  deals,
}: TasksViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "MEDIUM" as (typeof TASK_PRIORITIES)[number],
    dueDate: "",
    assigneeId: members[0]?.id ?? "",
    customerId: "",
    dealId: "",
  });

  const handleToggleDone = (task: TaskItem) => {
    if (!canWrite) return;
    const nextStatus = task.status === "DONE" ? "TODO" : "DONE";
    startTransition(async () => {
      const res = await updateTaskStatusAction(orgSlug, {
        taskId: task.id,
        status: nextStatus,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success(
        nextStatus === "DONE" ? "Task marked complete." : "Task reopened."
      );
      router.refresh();
    });
  };

  const handleDelete = (taskId: string) => {
    startTransition(async () => {
      const res = await deleteTaskAction(orgSlug, taskId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast.success("Task deleted.");
      router.refresh();
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await createTaskAction(orgSlug, {
      ...form,
      customerId: form.customerId || undefined,
      dealId: form.dealId || undefined,
      dueDate: form.dueDate || undefined,
      description: form.description || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success(`Task "${form.title}" created.`);
    setShowModal(false);
    setForm({
      title: "",
      description: "",
      priority: "MEDIUM",
      dueDate: "",
      assigneeId: members[0]?.id ?? "",
      customerId: "",
      dealId: "",
    });
    router.refresh();
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button
              key={f.key}
              type="button"
              size="sm"
              variant={activeFilter === f.key ? "default" : "outline"}
              onClick={() =>
                router.push(
                  f.key === "all"
                    ? `/w/${orgSlug}/tasks`
                    : `/w/${orgSlug}/tasks?filter=${f.key}`
                )
              }
            >
              {f.label}
            </Button>
          ))}
        </div>

        {canWrite && (
          <Button
            type="button"
            onClick={() => {
              setError(null);
              setShowModal(true);
            }}
            className="bg-brand hover:bg-brand/90 text-white shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        )}
      </div>

      {/* Tasks List */}
      <Card>
        <CardContent className="p-0">
          {tasks.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              No tasks match this view.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {tasks.map((task) => {
                const isDone = task.status === "DONE";
                return (
                  <div
                    key={task.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={!canWrite || isPending}
                        onClick={() => handleToggleDone(task)}
                        aria-label={`Mark ${task.title} as ${isDone ? "incomplete" : "complete"}`}
                        className="mt-0.5 text-muted-foreground hover:text-brand cursor-pointer disabled:cursor-default"
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            isDone && "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>Assignee: {task.assigneeName}</span>
                          {task.customerId && task.customerLabel && (
                            <Link
                              href={`/w/${orgSlug}/customers/${task.customerId}`}
                              className="text-brand hover:underline"
                            >
                              Customer: {task.customerLabel}
                            </Link>
                          )}
                          {task.dealId && task.dealTitle && (
                            <Link
                              href={`/w/${orgSlug}/deals/${task.dealId}`}
                              className="text-brand hover:underline"
                            >
                              Deal: {task.dealTitle}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 pl-8 sm:pl-0">
                      {task.dueDate && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs",
                            task.isOverdue
                              ? "font-medium text-destructive"
                              : "text-muted-foreground"
                          )}
                        >
                          {task.isOverdue ? (
                            <AlertCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Calendar className="h-3.5 w-3.5" />
                          )}
                          {formatDate(task.dueDate)}
                        </span>
                      )}

                      <Badge
                        variant={PRIORITY_BADGE[task.priority] ?? "secondary"}
                      >
                        {task.priority}
                      </Badge>

                      {canWrite && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isPending}
                          onClick={() => handleDelete(task.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Task Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Create Follow-up Task</h2>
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
              <div className="space-y-1">
                <Label htmlFor="task-title">Task Title *</Label>
                <Input
                  id="task-title"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Send updated pricing proposal"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="task-desc">Description</Label>
                <textarea
                  id="task-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Optional details or agenda items..."
                  className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="task-priority">Priority</Label>
                  <select
                    id="task-priority"
                    value={form.priority}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        priority: e.target.value as (typeof TASK_PRIORITIES)[number],
                      })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="task-due">Due Date</Label>
                  <Input
                    id="task-due"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) =>
                      setForm({ ...form, dueDate: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="task-assignee">Assignee</Label>
                  <select
                    id="task-assignee"
                    value={form.assigneeId}
                    onChange={(e) =>
                      setForm({ ...form, assigneeId: e.target.value })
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="task-customer">Link Customer</Label>
                  <select
                    id="task-customer"
                    value={form.customerId}
                    onChange={(e) =>
                      setForm({ ...form, customerId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    <option value="">None</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company ? `${c.company} (${c.name})` : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="task-deal">Link Deal</Label>
                  <select
                    id="task-deal"
                    value={form.dealId}
                    onChange={(e) =>
                      setForm({ ...form, dealId: e.target.value })
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    <option value="">None</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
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
                      Creating...
                    </>
                  ) : (
                    "Create Task"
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

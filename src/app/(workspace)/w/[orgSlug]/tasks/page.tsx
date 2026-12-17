import type { Metadata } from "next";
import { Suspense } from "react";
import { TasksView } from "@/features/tasks/components/tasks-view";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission, requireTenantPage } from "@/lib/permissions/guard";
import { listTasks } from "@/server/services/engagement.service";

export const metadata: Metadata = {
  title: "Tasks & Reminders",
};

async function TasksPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const [{ orgSlug }, sp] = await Promise.all([params, searchParams]);
  const ctx = await requireTenantPage(orgSlug, PERMISSIONS.TASKS_READ);
  const filter = sp.filter ?? "all";
  const data = await listTasks(ctx, { filter });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Tasks &amp; Reminders
        </h1>
        <p className="text-sm text-muted-foreground">
          Track follow-ups, overdue reminders, and deal action items across your team.
        </p>
      </div>

      <TasksView
        orgSlug={orgSlug}
        activeFilter={filter}
        canWrite={hasPermission(ctx, PERMISSIONS.TASKS_WRITE)}
        tasks={data.tasks}
        members={data.members}
        customers={data.customers}
        deals={data.deals}
      />
    </div>
  );
}

export default function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-44 animate-pulse rounded bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <TasksPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

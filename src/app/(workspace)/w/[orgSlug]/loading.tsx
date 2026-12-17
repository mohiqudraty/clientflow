export default function WorkspaceLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded-md bg-muted" />
        <div className="h-4 w-80 max-w-full rounded-md bg-muted/80" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-xl border border-border/60 bg-card p-5"
          >
            <div className="h-3.5 w-24 rounded bg-muted" />
            <div className="mt-4 h-7 w-32 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-xl border border-border/60 bg-card" />
    </div>
  );
}

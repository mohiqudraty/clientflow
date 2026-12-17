"use client";

import { Building2, Kanban, Search, Target, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface SearchResults {
  customers: { id: string; name: string; company: string | null }[];
  leads: {
    id: string;
    firstName: string;
    lastName: string;
    company: string | null;
  }[];
  deals: { id: string; title: string; status: string }[];
}

export function CommandSearch({ orgSlug }: { orgSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    customers: [],
    leads: [],
    deals: [],
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/w/${encodeURIComponent(orgSlug)}/search?q=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as SearchResults;
          setResults(data);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, orgSlug]);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const activeResults =
    query.trim().length < 2
      ? { customers: [], leads: [], deals: [] }
      : results;

  const hasAny =
    activeResults.customers.length > 0 ||
    activeResults.leads.length > 0 ||
    activeResults.deals.length > 0;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Search workspace"
        className="sm:hidden h-8 w-8 text-muted-foreground"
      >
        <Search className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="hidden sm:inline-flex gap-2 text-muted-foreground"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="text-xs">Search workspace...</span>
        <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono">
          Ctrl K
        </kbd>
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-20"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search customers, leads, or deals..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3 text-sm">
              {query.trim().length < 2 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  Type at least 2 characters to search within this organization.
                </p>
              ) : loading ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  Searching...
                </p>
              ) : !hasAny ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No matching records found.
                </p>
              ) : (
                <div className="space-y-4">
                  {activeResults.customers.length > 0 && (
                    <div>
                      <p className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Customers
                      </p>
                      {activeResults.customers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            navigate(`/w/${orgSlug}/customers/${c.id}`)
                          }
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent cursor-pointer"
                        >
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {c.name}
                            {c.company ? ` · ${c.company}` : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {activeResults.leads.length > 0 && (
                    <div>
                      <p className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Leads
                      </p>
                      {activeResults.leads.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() =>
                            navigate(`/w/${orgSlug}/leads/${l.id}`)
                          }
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent cursor-pointer"
                        >
                          <Target className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {l.firstName} {l.lastName}
                            {l.company ? ` · ${l.company}` : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {activeResults.deals.length > 0 && (
                    <div>
                      <p className="px-2 mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Deals
                      </p>
                      {activeResults.deals.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() =>
                            navigate(`/w/${orgSlug}/deals/${d.id}`)
                          }
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-accent cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <Kanban className="h-4 w-4 text-muted-foreground" />
                            <span>{d.title}</span>
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {d.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

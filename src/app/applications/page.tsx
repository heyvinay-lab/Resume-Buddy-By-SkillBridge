"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Eye,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AddApplicationModal } from "@/components/applications/AddApplicationModal";
import { InterviewVaultModal } from "@/components/applications/InterviewVaultModal";
import { useAuth } from "@/components/auth/AuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useToast } from "@/components/ui/ToastProvider";
import {
  deleteApplicationById,
  fetchApplications,
  fetchResumes,
  patchApplicationById,
} from "@/lib/api/client";
import type {
  ApplicationStatus,
  ApplicationWithResume,
  TailoredResume,
} from "@/types/resume";

const FILTER_OPTIONS: ReadonlyArray<"All" | ApplicationStatus> = [
  "All",
  "Saved",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
];

const STATUS_STYLE: Record<ApplicationStatus, string> = {
  Saved: "border-stone-300 bg-stone-100 text-stone-800",
  Applied: "border-blue-200 bg-blue-50 text-blue-800",
  Interviewing: "border-accent/30 bg-accent-soft text-accent",
  Offer: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Rejected: "border-red-200 bg-red-50 text-red-700",
};

export default function ApplicationsPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<ApplicationWithResume[]>([]);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);

  const [statusFilter, setStatusFilter] = useState<"All" | ApplicationStatus>(
    "All"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [vaultApp, setVaultApp] = useState<ApplicationWithResume | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;

    async function load() {
      try {
        const [appsRes, resumesRes] = await Promise.all([
          fetchApplications("All", (msg) =>
            showToast({ type: "error", message: msg })
          ),
          fetchResumes((msg) => showToast({ type: "error", message: msg })),
        ]);
        if (!active) return;
        setApplications(appsRes.applications);
        setResumes(resumesRes.resumes);
      } catch {
        // Error toast already shown
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [authLoading, user, showToast]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== "All" && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.company_name.toLowerCase().includes(q) ||
        app.role_title.toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, searchQuery]);

  const handleStatusChange = async (
    appId: string,
    nextStatus: ApplicationStatus
  ) => {
    const prev = applications;
    setApplications((curr) =>
      curr.map((a) => (a.id === appId ? { ...a, status: nextStatus } : a))
    );

    try {
      const res = await patchApplicationById(
        appId,
        {
          status: nextStatus,
          ...(nextStatus === "Applied"
            ? { applied_at: new Date().toISOString() }
            : {}),
        },
        (msg) => showToast({ type: "error", message: msg })
      );
      setApplications((curr) =>
        curr.map((a) => (a.id === appId ? res.application : a))
      );
    } catch {
      setApplications(prev);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteApplicationById(id, (msg) =>
        showToast({ type: "error", message: msg })
      );
      setApplications((curr) => curr.filter((a) => a.id !== id));
      setConfirmDeleteId(null);
      if (vaultApp?.id === id) setVaultApp(null);
      showToast({ type: "info", message: "Application deleted." });
    } catch {
      // Handled via toast
    }
  };

  return (
    <AppShell
      title="Application Tracker & Interview Vault"
      subtitle="Track every role and open the exact tailored resume + JD side-by-side before interviews."
      actions={
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Application
        </button>
      }
    >
      <div className={vaultApp ? "space-y-5 print:hidden" : "space-y-5"}>
        {/* Filters & Search */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatusFilter(opt)}
                  className={
                    active
                      ? "shrink-0 rounded-xl bg-ink px-3 py-1.5 text-xs font-semibold text-white"
                      : "shrink-0 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                  }
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company or role..."
              className="w-full rounded-xl border border-border bg-surface py-2 pr-3 pl-9 text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex h-56 items-center justify-center rounded-2xl border border-border bg-surface">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <Briefcase className="mx-auto h-7 w-7 text-ink-muted" />
            <p className="mt-2 text-sm font-semibold text-ink">
              No matching applications found.
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Save a tailored resume from the Studio or click Add Application.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-surface shadow-2xs md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Company & Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Linked Resume</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredApps.map((app) => (
                    <tr key={app.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => setVaultApp(app)}
                          className="text-left"
                        >
                          <p className="font-display text-sm font-bold text-ink hover:text-accent">
                            {app.company_name}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {app.role_title}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Status for ${app.company_name}`}
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(
                              app.id,
                              e.target.value as ApplicationStatus
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold focus:outline-none ${STATUS_STYLE[app.status]}`}
                        >
                          <option value="Saved">Saved</option>
                          <option value="Applied">Applied</option>
                          <option value="Interviewing">Interviewing</option>
                          <option value="Offer">Offer</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        {app.tailored_resume ? (
                          <span className="font-mono text-[11px] font-medium text-ink">
                            {app.tailored_resume.title}
                          </span>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-ink-muted">
                        {app.notes || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setVaultApp(app)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 font-semibold text-ink hover:border-accent hover:text-accent"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Vault
                          </button>

                          {confirmDeleteId === app.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(app.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(app.id)}
                              aria-label={`Delete ${app.company_name}`}
                              className="rounded-lg border border-border p-1.5 text-ink-muted hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile/Tablet Cards */}
            <div className="space-y-3 md:hidden">
              {filteredApps.map((app) => (
                <div
                  key={app.id}
                  className="space-y-3 rounded-2xl border border-border bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">
                        {app.company_name}
                      </h3>
                      <p className="text-xs text-ink-muted">{app.role_title}</p>
                    </div>
                    <select
                      value={app.status}
                      onChange={(e) =>
                        handleStatusChange(
                          app.id,
                          e.target.value as ApplicationStatus
                        )
                      }
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold ${STATUS_STYLE[app.status]}`}
                    >
                      <option value="Saved">Saved</option>
                      <option value="Applied">Applied</option>
                      <option value="Interviewing">Interviewing</option>
                      <option value="Offer">Offer</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>

                  {app.notes ? (
                    <p className="text-xs text-ink-muted">{app.notes}</p>
                  ) : null}

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => setVaultApp(app)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft/70 px-3 py-1.5 text-xs font-semibold text-accent"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Open Vault
                    </button>

                    {confirmDeleteId === app.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(app.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(app.id)}
                        className="rounded-lg border border-border p-1.5 text-ink-muted hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <AddApplicationModal
        open={addOpen}
        resumes={resumes}
        onClose={() => setAddOpen(false)}
        onCreated={(app) => setApplications((prev) => [app, ...prev])}
      />

      <InterviewVaultModal
        key={vaultApp?.id ?? "closed"}
        application={vaultApp}
        onClose={() => setVaultApp(null)}
        onUpdated={(updated) => {
          setVaultApp(updated);
          setApplications((prev) =>
            prev.map((a) => (a.id === updated.id ? updated : a))
          );
        }}
      />
    </AppShell>
  );
}

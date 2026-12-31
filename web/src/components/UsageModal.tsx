import { useEffect, useState } from "react";
import { Activity, X } from "lucide-react";
import { fetchUsageDashboard } from "../lib/api";
import type { UsageDashboardResponse } from "../types/brief";

interface UsageModalProps {
  open: boolean;
  onClose: () => void;
}

export function UsageModal({ open, onClose }: UsageModalProps) {
  const [data, setData] = useState<UsageDashboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    fetchUsageDashboard()
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load usage")
      );
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="usage-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2
              id="usage-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Mindcase Scenario B — Daily Usage &amp; Budget
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close usage dashboard"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        {!error && !data && (
          <p className="mt-4 text-sm text-slate-500">Loading usage metrics...</p>
        )}

        {data && (
          <div className="mt-4 space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="block text-xs text-slate-500">Web Search</span>
                <span className="mt-1 block text-lg font-bold text-slate-900">
                  {data.budget.searchResultsUsed}/{data.budget.searchResultsCap}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="block text-xs text-slate-500">Web Extract</span>
                <span className="mt-1 block text-lg font-bold text-slate-900">
                  {data.budget.extractedPagesUsed}/{data.budget.extractedPagesCap}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="block text-xs text-slate-500">YouTube</span>
                <span className="mt-1 block text-lg font-bold text-slate-900">
                  {data.budget.youtubeVideosUsed}/{data.budget.youtubeVideosCap}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <span className="block text-xs text-slate-500">Daily Spend</span>
                <span className="mt-1 block text-lg font-bold text-teal-800">
                  ${data.budget.estimatedSpendUsd.toFixed(4)} / $
                  {data.budget.dailyCapUsd.toFixed(3)}
                </span>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
              <strong>Today&apos;s Shared Ingestion Job:</strong>{" "}
              {data.todayJob ? data.todayJob.status : "Not run yet"}
              {data.budget.budgetExhausted && (
                <span className="ml-2 font-semibold text-rose-700">
                  (Daily cap reached — serving cached content)
                </span>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recent Mindcase API Calls
              </h3>
              {data.recentLogs.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No Mindcase API calls recorded yet.
                </p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {data.recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-slate-800">
                        {log.endpoint}
                      </span>
                      <span className="text-slate-600">
                        ${log.estimated_charge_usd.toFixed(4)} ·{" "}
                        {log.success ? "OK" : "ERR"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

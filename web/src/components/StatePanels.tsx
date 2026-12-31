import { AlertTriangle, Compass, Loader2 } from "lucide-react";

export function LoadingPanel() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm"
    >
      <Loader2
        className="h-8 w-8 animate-spin text-teal-700"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm font-semibold text-slate-900">
        Fetching source-backed exam updates...
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Checking cache, ranking relevant sources, and preserving exact dates.
      </p>
    </div>
  );
}

export function EmptyPanel() {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <Compass className="h-8 w-8 text-slate-400" aria-hidden="true" />
      <h2 className="mt-3 text-base font-semibold text-slate-900">
        Ready when you are
      </h2>
      <p className="mt-1 max-w-md text-sm text-slate-600">
        Select your target exam and subject above, then click{" "}
        <span className="font-semibold text-slate-800">
          Generate Today&apos;s Exam Brief
        </span>{" "}
        to get concise, source-linked study notes.
      </p>
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-900"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
          aria-hidden="true"
        />
        <div className="flex-1">
          <h3 className="text-sm font-semibold">Could not generate brief</h3>
          <p className="mt-1 text-sm text-rose-800">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

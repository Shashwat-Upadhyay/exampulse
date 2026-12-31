import { Activity, BookOpenCheck, ShieldCheck } from "lucide-react";

interface HeaderProps {
  isDemoMode: boolean;
  onOpenUsage: () => void;
}

export function Header({ isDemoMode, onOpenUsage }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <a
          href="/"
          className="flex items-center gap-2.5 text-slate-900 no-underline"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shadow-sm">
            <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight">
              ExamPulse
            </span>
            <span className="block text-xs text-slate-500">
              Stop scrolling. Start preparing.
            </span>
          </div>
        </a>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenUsage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Activity className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span className="hidden sm:inline">Usage &amp; Budget</span>
          </button>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              isDemoMode
                ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                : "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {isDemoMode ? "Demo Preview" : "Live Mindcase Sources"}
          </span>
        </div>
      </div>
    </header>
  );
}

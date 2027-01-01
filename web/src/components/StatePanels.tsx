import { AlertTriangle, BookOpen, CheckSquare, Link2, Loader2 } from "lucide-react";

export function EmptyBriefPanel({
  examName,
  subject,
  onGenerate,
  onPreviewDemo,
  onDismiss,
}: {
  examName: string;
  subject: string;
  onGenerate: () => void;
  onPreviewDemo: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--ep-text)]">
            What your {examName} brief includes
          </h2>
          <p className="mt-1 text-sm text-[var(--ep-muted)]">
            Pick an exam and subject above to get a source-backed brief for{" "}
            <strong className="text-[var(--ep-text)]">{subject}</strong>—no
            account required.
          </p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] text-xs font-medium text-[var(--ep-muted)] underline underline-offset-4 hover:text-[var(--ep-text)]"
          >
            Hide guide
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ep-text)]">
            <Link2
              className="h-3.5 w-3.5 text-[var(--ep-accent)]"
              aria-hidden="true"
            />
            <span>1. Verified sources</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ep-muted)]">
            Primary links and exact publication dates—missing dates are flagged,
            never guessed.
          </p>
        </div>

        <div className="border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ep-text)]">
            <BookOpen
              className="h-3.5 w-3.5 text-[var(--ep-accent)]"
              aria-hidden="true"
            />
            <span>2. Exam-ready notes</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ep-muted)]">
            Key facts and analytical angles tailored to {examName} syllabus
            needs.
          </p>
        </div>

        <div className="border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--ep-text)]">
            <CheckSquare
              className="h-3.5 w-3.5 text-[var(--ep-accent)]"
              aria-hidden="true"
            />
            <span>3. Practice check</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ep-muted)]">
            Quick MCQs with source-grounded explanations to test your recall.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onGenerate}
          className="inline-flex min-h-[44px] items-center justify-center bg-[var(--ep-accent)] px-4 py-2 text-xs font-bold text-[var(--ep-accent-text)] transition-colors hover:bg-[var(--ep-accent-hover)]"
        >
          Generate today&apos;s brief
        </button>
        <button
          type="button"
          onClick={onPreviewDemo}
          className="inline-flex min-h-[44px] items-center justify-center border border-[var(--ep-border)] bg-[var(--ep-bg)] px-4 py-2 text-xs font-semibold text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
        >
          Try demo first
        </button>
        <span className="text-xs text-[var(--ep-muted)]">
          Usually ready in 3–6 seconds
        </span>
      </div>
    </div>
  );
}

export function LoadingPanel({ onCancel }: { onCancel?: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center border border-[var(--ep-border)] bg-[var(--ep-box)] px-6 py-12 text-center"
    >
      <Loader2
        className="h-7 w-7 text-[var(--ep-accent)] motion-safe:animate-spin"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm font-semibold text-[var(--ep-text)]">
        Building today&apos;s exam brief...
      </p>
      <p className="mt-1 text-xs text-[var(--ep-muted)]">
        Gathering verified updates and checking publication dates.
      </p>
      {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-4 min-h-[44px] border border-[var(--ep-border)] bg-[var(--ep-bg)] px-4 py-2 text-xs font-semibold text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
          >
            Cancel generation
          </button>
      )}
    </div>
  );
}

export function ErrorPanel({
  title = "Could not load brief",
  message,
  onRetry,
  onPreviewDemo,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  onPreviewDemo?: () => void;
}) {
  return (
    <div
      role="alert"
      className="border border-[var(--ep-err)] bg-[var(--ep-err-tint)] p-5 text-[var(--ep-text)]"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ep-err)]"
          aria-hidden="true"
        />
        <div className="flex-1">
          <h2 className="text-sm font-bold">{title}</h2>
          <p className="mt-1 text-sm text-[var(--ep-muted)]">{message}</p>
          {(onRetry || onPreviewDemo) && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="min-h-[44px] border border-[var(--ep-err)] bg-[var(--ep-box)] px-4 py-2 text-xs font-semibold text-[var(--ep-err)] hover:opacity-90"
                >
                  Try again
                </button>
              )}
              {onPreviewDemo && (
                <button
                  type="button"
                  onClick={onPreviewDemo}
                  className="min-h-[44px] border border-[var(--ep-border)] bg-[var(--ep-box)] px-4 py-2 text-xs font-semibold text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
                >
                  Preview demo brief
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

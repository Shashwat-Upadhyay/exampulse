import type { RefObject } from "react";
import {
  Bookmark,
  Check,
  Clock,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { recordStudyProgress } from "../lib/api";
import { formatDisplayDateTime } from "../lib/html";
import type { BriefResponse } from "../types/brief";
import { BriefCard } from "./BriefCard";
import { McqSection } from "./McqSection";
import { EmptyBriefPanel, ErrorPanel, LoadingPanel } from "./StatePanels";
import { VideoSection } from "./VideoSection";

interface BriefResultsProps {
  resultsRef: RefObject<HTMLElement | null>;
  examName: string;
  subject: string;
  showGuide: boolean;
  loading: boolean;
  error: string | null;
  brief: BriefResponse | null;
  isCurrentSaved: boolean;
  saving: boolean;
  removingId: string | null;
  copied: boolean;
  copyFallbackUrl: string | null;
  actionError: string | null;
  feedbackSent: "up" | "down" | null;
  submittingFeedback: boolean;
  onGenerate: () => void;
  onPreviewDemo: () => void;
  onDismissGuide: () => void;
  onCancelLoading: () => void;
  onRetryError: () => void;
  onToggleSave: () => void;
  onShare: () => void;
  onFeedback: (choice: "up" | "down") => void;
  onBackToPicker: () => void;
}

export function BriefResults({
  resultsRef,
  examName,
  subject,
  showGuide,
  loading,
  error,
  brief,
  isCurrentSaved,
  saving,
  removingId,
  copied,
  copyFallbackUrl,
  actionError,
  feedbackSent,
  submittingFeedback,
  onGenerate,
  onPreviewDemo,
  onDismissGuide,
  onCancelLoading,
  onRetryError,
  onToggleSave,
  onShare,
  onFeedback,
  onBackToPicker,
}: BriefResultsProps) {
  if (!loading && !error && !brief && !showGuide) return null;

  const hasUndated = brief?.items.some(
    (i) => !i.published_at || i.published_at === "date not provided"
  );

  return (
    <section
      ref={resultsRef}
      tabIndex={-1}
      aria-label="Brief results"
      className="mt-10 space-y-5 border-t border-[var(--ep-border)] pt-8 focus:outline-none"
    >
      {!loading && !error && !brief && showGuide && (
        <EmptyBriefPanel
          examName={examName}
          subject={subject}
          onGenerate={onGenerate}
          onPreviewDemo={onPreviewDemo}
          onDismiss={onDismissGuide}
        />
      )}

      {loading && <LoadingPanel onCancel={onCancelLoading} />}

      {!loading && error && (
        <ErrorPanel
          message={error}
          onRetry={onRetryError}
          onPreviewDemo={onPreviewDemo}
        />
      )}

      {!loading && !error && brief && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ep-border)] bg-[var(--ep-box)] px-4 py-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[var(--ep-text)]">
                  {brief.title}
                </h2>
                {brief.generation_mode === "demo" && (
                  <span className="border border-[var(--ep-warn)] bg-[var(--ep-warn-tint)] px-2 py-0.5 text-xs font-semibold text-[var(--ep-warn)]">
                    Demo Data
                  </span>
                )}
                {brief.cached && !brief.budget_exhausted && (
                  <span className="inline-flex items-center gap-1 border border-[var(--ep-border)] bg-[var(--ep-bg)] px-2 py-0.5 text-xs font-medium text-[var(--ep-muted)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Cached
                  </span>
                )}
                {brief.budget_exhausted && (
                  <span className="border border-[var(--ep-warn)] bg-[var(--ep-warn-tint)] px-2 py-0.5 text-xs font-medium text-[var(--ep-warn)]">
                    Showing latest saved brief (daily live limit reached)
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono text-[13px] font-medium text-[var(--ep-muted)]">
                Retrieved {formatDisplayDateTime(brief.retrieved_at)}
                {hasUndated && " · Missing dates marked per item"}
              </p>
            </div>

            {brief.generation_mode === "demo" ? (
              <p className="text-xs font-medium text-[var(--ep-warn)]">
                Demo preview — generate a live brief to save or share.
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving || removingId === brief.id}
                  aria-pressed={isCurrentSaved}
                  onClick={onToggleSave}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    isCurrentSaved
                      ? "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-accent)]"
                      : "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-text)] hover:border-[var(--ep-muted)]"
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  {saving ? "Saving..." : isCurrentSaved ? "Saved" : "Save"}
                </button>

                <button
                  type="button"
                  onClick={onShare}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-[var(--ep-accent)] bg-[var(--ep-tint)] px-3 py-2 text-xs font-semibold text-[var(--ep-accent)] hover:opacity-90"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Share Brief
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {copyFallbackUrl && (
            <div className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-3 text-xs text-[var(--ep-text)]">
              <label
                htmlFor="share-fallback-input"
                className="block font-semibold"
              >
                Copy this public brief link:
              </label>
              <input
                id="share-fallback-input"
                type="text"
                readOnly
                value={copyFallbackUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-1.5 min-h-[44px] w-full border border-[var(--ep-border)] bg-[var(--ep-bg)] px-3 py-2 text-xs text-[var(--ep-text)]"
              />
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="border border-[var(--ep-err)] bg-[var(--ep-err-tint)] px-4 py-2.5 text-xs font-medium text-[var(--ep-err)]"
            >
              {actionError}
            </div>
          )}

          {brief.items.length === 0 ? (
            <div className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-6 text-center text-sm text-[var(--ep-muted)]">
              No verified updates were found for this subject today. Try another
              subject or preview the demo brief.
            </div>
          ) : (
            <div className="space-y-4">
              {brief.items.map((item, idx) => (
                <BriefCard
                  key={item.id}
                  item={item}
                  index={idx}
                  isDemo={brief.generation_mode === "demo"}
                />
              ))}
            </div>
          )}

          {brief.videos && brief.videos.length > 0 && (
            <VideoSection videos={brief.videos} />
          )}

          <McqSection
            key={brief.id}
            questions={brief.questions}
            briefTitle={brief.title}
            onQuizComplete={(score, total) => {
              if (brief.generation_mode !== "demo") {
                recordStudyProgress(brief.id, score, total).catch(() => {});
              }
            }}
          />

          {brief.generation_mode !== "demo" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--ep-border)] bg-[var(--ep-box)] px-5 py-3.5">
              <span className="text-sm font-medium text-[var(--ep-text)]">
                {feedbackSent
                  ? "Thanks for the feedback."
                  : "Was this brief useful?"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submittingFeedback || feedbackSent !== null}
                  aria-pressed={feedbackSent === "up"}
                  onClick={() => onFeedback("up")}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    feedbackSent === "up"
                      ? "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-accent)]"
                      : "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-text)] hover:border-[var(--ep-muted)]"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Helpful
                </button>
                <button
                  type="button"
                  disabled={submittingFeedback || feedbackSent !== null}
                  aria-pressed={feedbackSent === "down"}
                  onClick={() => onFeedback("down")}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    feedbackSent === "down"
                      ? "border-[var(--ep-err)] bg-[var(--ep-err-tint)] text-[var(--ep-err)]"
                      : "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-text)] hover:border-[var(--ep-muted)]"
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Needs work
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 md:hidden">
            <button
              type="button"
              onClick={onBackToPicker}
              className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--ep-border)] bg-[var(--ep-box)] px-4 py-2 text-xs font-semibold text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
            >
              Back to exam &amp; subject picker
            </button>
          </div>
        </>
      )}
    </section>
  );
}

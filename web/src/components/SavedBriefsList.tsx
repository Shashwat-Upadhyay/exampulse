import { Trash2 } from "lucide-react";
import type { SavedBriefSummary } from "../lib/api";

interface SavedBriefsListProps {
  items: SavedBriefSummary[];
  activeBriefId?: string;
  loading: boolean;
  error: string | null;
  removingId: string | null;
  lastRemoved: SavedBriefSummary | null;
  onRetry: () => void;
  onOpen: (briefId: string) => void;
  onRemove: (briefId: string) => void;
  onUndoRemove: () => void;
}

export function SavedBriefsList({
  items,
  activeBriefId,
  loading,
  error,
  removingId,
  lastRemoved,
  onRetry,
  onOpen,
  onRemove,
  onUndoRemove,
}: SavedBriefsListProps) {
  return (
    <div className="border-t border-[var(--ep-border)] pt-5">
      <h2 className="text-sm font-bold text-[var(--ep-text)]">Saved briefs</h2>

      {lastRemoved && (
        <div className="mt-2 flex items-center justify-between gap-2 border border-[var(--ep-border)] bg-[var(--ep-box)] px-3 py-2 text-xs">
          <span className="truncate text-[var(--ep-muted)]">
            Removed &ldquo;{lastRemoved.title}&rdquo;
          </span>
          <button
            type="button"
            onClick={onUndoRemove}
            className="min-h-[44px] shrink-0 font-semibold text-[var(--ep-accent)] underline underline-offset-4 hover:text-[var(--ep-accent-hover)]"
          >
            Undo
          </button>
        </div>
      )}

      {loading ? (
        <p className="mt-1.5 text-sm text-[var(--ep-muted)]">
          Loading saved briefs...
        </p>
      ) : error ? (
        <div role="alert" className="mt-2 space-y-2">
          <p className="text-sm text-[var(--ep-err)]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[44px] items-center border border-[var(--ep-err)] bg-[var(--ep-box)] px-3 py-1.5 text-xs font-semibold text-[var(--ep-err)] hover:opacity-90"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="mt-1.5 text-sm text-[var(--ep-muted)]">
          Briefs you save will appear here—no account needed.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-2">
          {items.map((s) => {
            const isActive = activeBriefId === s.brief_id;
            return (
              <li
                key={s.brief_id}
                className={`flex items-center justify-between border ${
                  isActive
                    ? "border-[var(--ep-accent)] bg-[var(--ep-tint)]"
                    : "border-[var(--ep-border)] bg-[var(--ep-box)]"
                }`}
              >
                <button
                  type="button"
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => onOpen(s.brief_id)}
                  className="min-h-[44px] min-w-0 flex-1 px-3 py-2 text-left text-xs font-semibold text-[var(--ep-text)] hover:text-[var(--ep-accent)]"
                >
                  <span className="line-clamp-2 block break-words">
                    {s.title}
                  </span>
                  <span className="block truncate text-[11px] font-normal text-[var(--ep-muted)]">
                    {s.exam} · {s.subject}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={removingId === s.brief_id}
                  aria-label={`Remove ${s.title} from saved briefs`}
                  onClick={() => onRemove(s.brief_id)}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border-l border-[var(--ep-border)] text-[var(--ep-muted)] hover:text-[var(--ep-err)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

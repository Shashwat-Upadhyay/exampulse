import { ExternalLink, PlayCircle } from "lucide-react";
import { decodeHtmlEntities, isSafeHttpUrl } from "../lib/html";
import type { YouTubeResource } from "../types/brief";

export function VideoSection({ videos }: { videos: YouTubeResource[] }) {
  const safeVideos = (videos ?? []).filter((v) => isSafeHttpUrl(v.url));
  if (safeVideos.length === 0) return null;

  return (
    <section
      aria-labelledby="videos-heading"
      className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-5"
    >
      <div className="flex items-center gap-2 border-b border-[var(--ep-border)] pb-3">
        <PlayCircle
          className="h-4 w-4 text-[var(--ep-accent)]"
          aria-hidden="true"
        />
        <h2
          id="videos-heading"
          className="text-base font-bold text-[var(--ep-text)]"
        >
          Related Educational Videos ({safeVideos.length})
        </h2>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {safeVideos.map((v) => {
          const hasDuration = Boolean(
            v.duration && v.duration !== "unknown" && v.duration.trim() !== ""
          );
          return (
            <a
              key={v.id}
              href={v.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] flex-col justify-between border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3.5 transition-colors hover:border-[var(--ep-accent)]"
            >
              <div>
                <p className="text-sm font-semibold text-[var(--ep-text)]">
                  {decodeHtmlEntities(v.title)}
                </p>
                <p className="mt-1 text-xs text-[var(--ep-muted)]">
                  {decodeHtmlEntities(v.channel_name)}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between font-mono text-[13px] font-medium text-[var(--ep-muted)]">
                <span
                  className={
                    !v.published_at || v.published_at === "date not provided"
                      ? "font-medium text-[var(--ep-warn)]"
                      : undefined
                  }
                >
                  {v.published_at && v.published_at !== "date not provided"
                    ? v.published_at
                    : "Date not provided"}
                  {hasDuration ? ` · ${v.duration}` : ""}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--ep-accent)]">
                  Watch
                  <span className="sr-only"> (opens in a new tab)</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

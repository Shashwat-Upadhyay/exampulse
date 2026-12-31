import { ExternalLink, PlayCircle } from "lucide-react";
import { decodeHtmlEntities } from "../lib/html";
import type { YouTubeResource } from "../types/brief";

export function VideoSection({ videos }: { videos: YouTubeResource[] }) {
  if (!videos || videos.length === 0) return null;

  return (
    <section
      aria-labelledby="videos-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <PlayCircle className="h-5 w-5 text-rose-600" aria-hidden="true" />
        <h2 id="videos-heading" className="text-base font-bold text-slate-900">
          Related Educational Videos ({videos.length})
        </h2>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {videos.map((v) => (
          <a
            key={v.id}
            href={v.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col justify-between rounded-lg border border-slate-200 p-3.5 transition hover:border-teal-400 hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {decodeHtmlEntities(v.title)}
              </p>
              <p className="mt-1 text-xs text-slate-600">{v.channel_name}</p>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                {v.published_at !== "date not provided"
                  ? v.published_at
                  : "Date not provided"}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                Watch <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

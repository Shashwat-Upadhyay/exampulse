import { Calendar, CheckCircle, ExternalLink, Globe, Tag } from "lucide-react";
import { decodeHtmlEntities } from "../lib/html";
import type { BriefItem } from "../types/brief";

interface BriefCardProps {
  item: BriefItem;
  index: number;
  isDemo?: boolean;
  onSourceClick?: (url: string) => void;
}

export function BriefCard({
  item,
  index,
  isDemo = false,
  onSourceClick,
}: BriefCardProps) {
  const isMissingDate =
    !item.published_at || item.published_at === "date not provided";

  const headline = decodeHtmlEntities(item.headline);
  const whatHappened = decodeHtmlEntities(item.what_happened);
  const sourceTitle = decodeHtmlEntities(item.source_title);
  const isExtracted = item.verification_status === "extracted_verified";

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-semibold text-white">
          #{index + 1}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
          <Globe className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          {item.publisher || item.source_domain}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
            isMissingDate
              ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              : "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          {isMissingDate ? "Publication date not provided" : item.published_at}
        </span>
        {!isDemo && (
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
              isExtracted
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-slate-50 text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            <CheckCircle className="h-3 w-3" aria-hidden="true" />
            {isExtracted ? "Extracted Article" : "Search Excerpt"}
          </span>
        )}
      </div>

      <h3 className="text-lg font-semibold leading-snug text-slate-900">
        {headline}
      </h3>

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
        <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Source Report — What happened
          </span>
          <p className="mt-1 text-slate-800">{whatHappened}</p>
        </div>

        <div>
          <span className="font-semibold text-slate-900">
            ExamPulse Analysis ({item.exam}):{" "}
          </span>
          <span>{item.why_it_matters}</span>
        </div>
      </div>

      {item.prelims_facts.length > 0 && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Key Exam Facts
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {item.prelims_facts.map((fact, idx) => (
              <li key={idx}>{decodeHtmlEntities(fact)}</li>
            ))}
          </ul>
        </div>
      )}

      {item.mains_angle && (
        <div className="mt-3 rounded-lg border border-teal-100 bg-teal-50/50 p-3.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            Mains / Practice Angle
          </h4>
          <p className="mt-1 text-sm text-slate-800">{item.mains_angle}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap gap-1.5">
          {item.syllabus_tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
            >
              <Tag className="h-3 w-3" aria-hidden="true" />
              {tag}
            </span>
          ))}
        </div>

        {isDemo ? (
          <span className="text-xs font-medium text-amber-800">
            {sourceTitle} (sample placeholder)
          </span>
        ) : (
          <a
            href={item.source_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onSourceClick?.(item.source_url)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline"
          >
            <span>{sourceTitle || "Read primary source"}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

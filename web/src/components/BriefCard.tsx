import { useState } from "react";
import { Calendar, CheckCircle, ExternalLink, Globe, Tag } from "lucide-react";
import {
  decodeHtmlEntities,
  formatDisplayDate,
  isSafeHttpUrl,
} from "../lib/html";
import { getExamSectionLabels, type BriefItem } from "../types/brief";

const TEMPLATE_ANALYSIS_PATTERNS = [
  /^.+?\(.+?\):\s*Relevant to .+\.$/i,
  /^Relevant to .+ syllabus preparation and current affairs linkage\.$/i,
];

const TEMPLATE_ANGLE_PATTERNS = [
  /^Analyze the policy, regulatory, or institutional implications of this development for .+\.$/i,
  /^Evaluate the institutional impact of recent .+ developments for .+\.$/i,
];

function isTemplateText(text: string, patterns: RegExp[]): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return patterns.some((p) => p.test(trimmed));
}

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
  const [expanded, setExpanded] = useState(false);

  const isMissingDate =
    !item.published_at || item.published_at === "date not provided";

  const headline = decodeHtmlEntities(item.headline);
  const whatHappened = decodeHtmlEntities(item.what_happened);
  const rawWhyItMatters = decodeHtmlEntities(item.why_it_matters);
  const rawMainsAngle = decodeHtmlEntities(item.mains_angle);
  const whyItMatters = isTemplateText(rawWhyItMatters, TEMPLATE_ANALYSIS_PATTERNS)
    ? ""
    : rawWhyItMatters;
  const mainsAngle = isTemplateText(rawMainsAngle, TEMPLATE_ANGLE_PATTERNS)
    ? ""
    : rawMainsAngle;
  const sourceTitle = decodeHtmlEntities(item.source_title);
  const isExtracted = item.verification_status === "extracted_verified";
  const hasSafeUrl = isSafeHttpUrl(item.source_url);
  const labels = getExamSectionLabels(item.exam);
  const canExpand = whatHappened.length > 220;

  return (
    <article className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-6">
      <div className="mb-3 flex flex-wrap items-center gap-2 font-mono text-[13px] font-medium">
        <span className="bg-[var(--ep-text)] px-2 py-0.5 tabular-nums text-[var(--ep-bg)]">
          #{index + 1}
        </span>
        <span className="inline-flex items-center gap-1 border border-[var(--ep-border)] bg-[var(--ep-bg)] px-2 py-0.5 text-[var(--ep-text)]">
          <Globe className="h-3.5 w-3.5 text-[var(--ep-muted)]" aria-hidden="true" />
          {item.publisher || item.source_domain}
        </span>
        <span
          className={`inline-flex items-center gap-1 border px-2 py-0.5 tabular-nums ${
            isMissingDate
              ? "border-[var(--ep-warn)] bg-[var(--ep-warn-tint)] text-[var(--ep-warn)]"
              : "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-accent)]"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          {isMissingDate
            ? "Publication date not provided"
            : formatDisplayDate(item.published_at)}
        </span>
        {!isDemo && (
          <span
            title={
              isExtracted
                ? "Full article text was retrieved from the source"
                : "Based on the source snippet; open the link for the full article"
            }
            className={`inline-flex items-center gap-1 border px-2 py-0.5 font-medium ${
              isExtracted
                ? "border-[var(--ep-ok)] bg-[var(--ep-ok-tint)] text-[var(--ep-ok)]"
                : "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-muted)]"
            }`}
          >
            <CheckCircle className="h-3 w-3" aria-hidden="true" />
            {isExtracted ? "Full article verified" : "Source snippet only"}
          </span>
        )}
      </div>

      <h3 className="max-w-[55ch] text-[18px] font-semibold leading-snug tracking-tight text-[var(--ep-text)]">
        {headline}
      </h3>

      <div className="mt-4 w-full space-y-3 text-base font-normal leading-[1.6] text-[var(--ep-text)]">
        <div className="w-full border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3">
          <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--ep-muted)]">
            Source Report — What happened
          </span>
          <p className={expanded ? "mt-1" : "mt-1 line-clamp-4"}>
            {whatHappened}
          </p>
          {canExpand && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="mt-1.5 inline-flex min-h-[36px] items-center text-xs font-semibold text-[var(--ep-accent)] underline underline-offset-4 hover:opacity-80"
            >
              {expanded ? "Show less" : "Read more"}
            </button>
          )}
        </div>

        {whyItMatters && (
          <div>
            <span className="font-semibold">
              ExamPulse Analysis ({item.exam}):{" "}
            </span>
            <span className="text-[var(--ep-muted)]">{whyItMatters}</span>
          </div>
        )}
      </div>

      {item.prelims_facts.length > 0 && (
        <div className="mt-4 w-full border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--ep-muted)]">
            {labels.factsHeading}
          </h4>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-base font-normal leading-[1.6] text-[var(--ep-text)]">
            {item.prelims_facts.map((fact, idx) => (
              <li key={idx}>{decodeHtmlEntities(fact)}</li>
            ))}
          </ul>
        </div>
      )}

      {mainsAngle && (
        <div className="mt-3 w-full border border-[var(--ep-accent)] bg-[var(--ep-tint)] p-3.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--ep-accent)]">
            {labels.analyticalHeading}
          </h4>
          <p className="mt-1 text-base font-normal leading-[1.6] text-[var(--ep-text)]">
            {mainsAngle}
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ep-border)] pt-3">
        <div className="flex flex-wrap gap-1.5">
          {item.syllabus_tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 border border-[var(--ep-border)] bg-[var(--ep-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--ep-muted)]"
            >
              <Tag className="h-3 w-3" aria-hidden="true" />
              {tag}
            </span>
          ))}
        </div>

        {isDemo ? (
          <span className="font-mono text-[13px] font-medium text-[var(--ep-warn)]">
            {sourceTitle} (sample placeholder)
          </span>
        ) : hasSafeUrl ? (
          <a
            href={item.source_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onSourceClick?.(item.source_url)}
            className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[13px] font-medium text-[var(--ep-accent)] underline underline-offset-4 hover:opacity-80"
          >
            <span>Read source</span>
            <span className="sr-only"> (opens in a new tab)</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-xs text-[var(--ep-muted)]">
            {sourceTitle} (source URL unavailable)
          </span>
        )}
      </div>
    </article>
  );
}

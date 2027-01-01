import { useState } from "react";
import { BookOpen, ExternalLink } from "lucide-react";
import { FREE_EXAM_RESOURCES } from "../data/resources";
import { EXAMS, type ExamId } from "../types/brief";

type FilterExam = "ALL" | ExamId;

export function ResourcesSection() {
  const [filterExam, setFilterExam] = useState<FilterExam>("ALL");

  const filtered =
    filterExam === "ALL"
      ? FREE_EXAM_RESOURCES
      : FREE_EXAM_RESOURCES.filter((r) => r.exams.includes(filterExam));

  return (
    <section aria-labelledby="resources-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            id="resources-heading"
            className="text-[30px] font-bold leading-tight tracking-tight text-[var(--ep-text)]"
          >
            Free Official Resources
          </h1>
          <p className="mt-1.5 text-base font-normal leading-[1.6] text-[var(--ep-muted)]">
            Verified government portals, PYQ archives, and textbooks for daily
            preparation.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter resources by examination"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={filterExam === "ALL"}
            onClick={() => setFilterExam("ALL")}
            className={`min-h-[44px] border px-3.5 py-2 text-sm font-semibold transition-colors ${
              filterExam === "ALL"
                ? "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-text)]"
                : "border-[var(--ep-border)] bg-[var(--ep-box)] text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
            }`}
          >
            All Exams
          </button>
          {EXAMS.map((item) => {
            const active = filterExam === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterExam(item.id)}
                className={`min-h-[44px] border px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-text)]"
                    : "border-[var(--ep-border)] bg-[var(--ep-box)] text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((resource) => (
          <article
            key={resource.id}
            className="flex flex-col justify-between border border-[var(--ep-border)] bg-[var(--ep-box)] p-5"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[13px] font-medium">
                <span className="inline-flex items-center gap-1.5 border border-[var(--ep-border)] bg-[var(--ep-bg)] px-2 py-0.5 text-[var(--ep-muted)]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {resource.category}
                </span>
                <span className="text-[var(--ep-muted)]">
                  {resource.exams.join(" · ")}
                </span>
              </div>

              <h2 className="mt-3 text-[18px] font-semibold leading-snug text-[var(--ep-text)]">
                {resource.title}
              </h2>
              <p className="mt-1.5 text-base font-normal leading-[1.6] text-[var(--ep-muted)]">
                {resource.description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--ep-border)] pt-3">
              <span className="font-mono text-[13px] font-medium text-[var(--ep-muted)]">
                {resource.sourceLabel}
              </span>
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[13px] font-medium text-[var(--ep-accent)] underline underline-offset-4 hover:opacity-80"
              >
                <span>Open resource</span>
                <span className="sr-only"> (opens in a new tab)</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

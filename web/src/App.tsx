import { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  Clock,
  Share2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Header } from "./components/Header";
import { BriefCard } from "./components/BriefCard";
import { McqSection } from "./components/McqSection";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "./components/StatePanels";
import { UsageModal } from "./components/UsageModal";
import { VideoSection } from "./components/VideoSection";
import { buildDemoBrief } from "./data/mockBriefs";
import {
  fetchSavedBriefs,
  fetchSharedBrief,
  generateBrief,
  recordStudyProgress,
  removeSavedBrief,
  saveBrief,
  submitFeedback,
  type SavedBriefSummary,
} from "./lib/api";
import { EXAMS, type BriefResponse, type ExamId } from "./types/brief";

export default function App() {
  const [exam, setExam] = useState<ExamId>("UPSC");
  const [subject, setSubject] = useState<string>(EXAMS[0].subjects[0]);
  const [brief, setBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<"up" | "down" | null>(null);
  const [usageOpen, setUsageOpen] = useState(false);
  const [savedBriefs, setSavedBriefs] = useState<SavedBriefSummary[]>([]);

  const activeExamConfig = EXAMS.find((e) => e.id === exam) ?? EXAMS[0];
  const isCurrentSaved = Boolean(
    brief && savedBriefs.some((s) => s.brief_id === brief.id)
  );

  useEffect(() => {
    fetchSavedBriefs().then(setSavedBriefs).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get("brief");
    if (!sharedId) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSharedBrief(sharedId)
      .then((data) => {
        if (!cancelled) {
          setBrief(data);
          setExam(data.exam);
          setSubject(data.subject);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load shared brief."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectExam = (nextExam: ExamId) => {
    setExam(nextExam);
    const nextConfig = EXAMS.find((e) => e.id === nextExam);
    if (nextConfig && !nextConfig.subjects.includes(subject)) {
      setSubject(nextConfig.subjects[0]);
    }
    if (brief && brief.exam !== nextExam) {
      setBrief(null);
      setError(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("brief");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleSelectSubject = (nextSubject: string) => {
    setSubject(nextSubject);
    if (brief && brief.subject !== nextSubject) {
      setBrief(null);
      setError(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("brief");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setCopied(false);
    setFeedbackSent(null);
    try {
      const data = await generateBrief({ exam, subject, window: "24h" });
      setBrief(data);
      const url = new URL(window.location.href);
      url.searchParams.set("brief", data.id);
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach the ExamPulse Worker API."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemo = () => {
    setError(null);
    setCopied(false);
    setFeedbackSent(null);
    setBrief(buildDemoBrief(exam, subject));
  };

  const handleShare = async () => {
    if (!brief || brief.generation_mode === "demo") return;
    const shareUrl = `${window.location.origin}/?brief=${encodeURIComponent(brief.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this public brief link:", shareUrl);
    }
  };

  const handleFeedback = async (choice: "up" | "down") => {
    setFeedbackSent(choice);
    if (!brief || brief.generation_mode === "demo") return;
    try {
      await submitFeedback(brief.id, choice === "up" ? 1 : -1);
    } catch {
      // Keep UI responsive
    }
  };

  const handleToggleSave = async () => {
    if (!brief || brief.generation_mode === "demo") return;
    try {
      if (isCurrentSaved) {
        await removeSavedBrief(brief.id);
        setSavedBriefs((prev) => prev.filter((s) => s.brief_id !== brief.id));
      } else {
        await saveBrief(brief.id);
        const updated = await fetchSavedBriefs();
        setSavedBriefs(updated);
      }
    } catch {
      // Ignore transient save error
    }
  };

  const handleOpenSaved = async (briefId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSharedBrief(briefId);
      setBrief(data);
      setExam(data.exam);
      setSubject(data.subject);
      const url = new URL(window.location.href);
      url.searchParams.set("brief", data.id);
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open saved brief."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        isDemoMode={brief?.generation_mode === "demo"}
        onOpenUsage={() => setUsageOpen(true)}
      />

      <UsageModal open={usageOpen} onClose={() => setUsageOpen(false)} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Free-first Competitive Exam Intelligence (8 Exams)
            </p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Stop scrolling. Start preparing.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Pick your examination and subject to generate a focused,
              source-linked study brief with publication dates, exam relevance,
              and practice MCQs. No account required.
            </p>
          </div>

          {/* Exam Selector (8 exams) */}
          <div className="mt-6">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              1. Choose Examination
            </span>
            <div
              role="radiogroup"
              aria-label="Select examination"
              className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
            >
              {EXAMS.map((item) => {
                const active = exam === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectExam(item.id)}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-teal-700 bg-teal-50/70 ring-1 ring-teal-700"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="text-sm font-bold text-slate-900">
                      {item.name}
                    </span>
                    <span className="text-xs text-slate-600">
                      {item.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject Selector */}
          <div className="mt-5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              2. Choose Subject ({activeExamConfig.name})
            </span>
            <div
              role="radiogroup"
              aria-label="Select subject"
              className="mt-2 flex flex-wrap gap-2"
            >
              {activeExamConfig.subjects.map((subj) => {
                const active = subject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectSubject(subj)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Action */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {loading ? "Generating Brief..." : "Generate Today's Exam Brief"}
            </button>

            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Preview Demo Brief
            </button>

            <span className="text-xs text-slate-500">
              Selected:{" "}
              <strong className="text-slate-700">{activeExamConfig.name}</strong>{" "}
              · <strong className="text-slate-700">{subject}</strong>
            </span>
          </div>
        </section>

        {/* Results Region */}
        <section className="mt-6 space-y-5" aria-live="polite">
          {loading && <LoadingPanel />}

          {!loading && error && (
            <ErrorPanel message={error} onRetry={handleGenerate} />
          )}

          {!loading && !error && !brief && <EmptyPanel />}

          {!loading && !error && brief && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {brief.title}
                    </h2>
                    {brief.generation_mode === "demo" && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        Demo Data
                      </span>
                    )}
                    {brief.cached && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Cached
                      </span>
                    )}
                    {brief.budget_exhausted && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                        Daily budget reached — showing latest cached brief
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Retrieved: {new Date(brief.retrieved_at).toLocaleString()}
                    {brief.items.some(
                      (i) =>
                        !i.published_at || i.published_at === "date not provided"
                    ) &&
                      " · Some sources omit publication dates (labelled individually)"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={brief.generation_mode === "demo"}
                    onClick={handleToggleSave}
                    title={
                      brief.generation_mode === "demo"
                        ? "Generate a live brief to save it"
                        : isCurrentSaved
                          ? "Remove from saved briefs"
                          : "Save brief for later"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      brief.generation_mode === "demo"
                        ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                        : isCurrentSaved
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    {isCurrentSaved ? "Saved" : "Save"}
                  </button>

                  <button
                    type="button"
                    disabled={brief.generation_mode === "demo"}
                    onClick={handleShare}
                    title={
                      brief.generation_mode === "demo"
                        ? "Generate a live brief to share its public URL"
                        : "Copy public share link"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      brief.generation_mode === "demo"
                        ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                        : "border-teal-700 bg-teal-50 text-teal-800 hover:bg-teal-100"
                    }`}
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
              </div>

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

              {/* One-tap feedback */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
                <span className="text-sm font-medium text-slate-700">
                  Was this brief useful?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleFeedback("up")}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      feedbackSent === "up"
                        ? "border-teal-700 bg-teal-50 text-teal-800"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFeedback("down")}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      feedbackSent === "down"
                        ? "border-rose-600 bg-rose-50 text-rose-800"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                    Needs work
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {savedBriefs.length > 0 && (
          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Your Saved Briefs ({savedBriefs.length})
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {savedBriefs.map((s) => (
                <button
                  key={s.brief_id}
                  type="button"
                  onClick={() => handleOpenSaved(s.brief_id)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-teal-500 hover:bg-teal-50"
                >
                  {s.title}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

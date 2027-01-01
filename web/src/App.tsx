import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BriefResults } from "./components/BriefResults";
import { Header } from "./components/Header";
import { ResourcesSection } from "./components/ResourcesSection";
import { SavedBriefsList } from "./components/SavedBriefsList";
import { buildDemoBrief } from "./data/mockBriefs";
import {
  fetchSavedBriefs,
  fetchSharedBrief,
  generateBrief,
  removeSavedBrief,
  saveBrief,
  submitFeedback,
  type SavedBriefSummary,
} from "./lib/api";
import { EXAMS, type BriefResponse, type ExamId } from "./types/brief";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage write failures in restricted environments
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"brief" | "resources">("brief");
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = readStorage("exampulse_theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  const [exam, setExam] = useState<ExamId>(() => {
    const saved = readStorage("exampulse_last_exam") as ExamId | null;
    return saved && EXAMS.some((e) => e.id === saved) ? saved : EXAMS[0].id;
  });
  const [subject, setSubject] = useState<string>(() => {
    const savedExam = readStorage("exampulse_last_exam") as ExamId | null;
    const cfg = EXAMS.find((e) => e.id === savedExam) ?? EXAMS[0];
    const savedSubj = readStorage("exampulse_last_subject");
    return savedSubj && cfg.subjects.includes(savedSubj)
      ? savedSubj
      : cfg.subjects[0];
  });

  const [brief, setBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedBriefId, setFailedBriefId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [copyFallbackUrl, setCopyFallbackUrl] = useState<string | null>(null);
  const [feedbackSent, setFeedbackSent] = useState<"up" | "down" | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [savedBriefs, setSavedBriefs] = useState<SavedBriefSummary[]>([]);
  const [lastRemoved, setLastRemoved] = useState<SavedBriefSummary | null>(
    null
  );
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(
    () => readStorage("exampulse_hide_guide") !== "true"
  );

  const activeAbortRef = useRef<AbortController | null>(null);
  const activeBriefIdRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);
  const examRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const subjectRefs = useRef<Array<HTMLButtonElement | null>>([]);

  activeBriefIdRef.current = brief?.id ?? null;

  const activeExamConfig = EXAMS.find((e) => e.id === exam);
  const displayExamName =
    activeExamConfig?.name ?? brief?.exam ?? EXAMS[0].name;
  const availableSubjects = activeExamConfig?.subjects ?? EXAMS[0].subjects;
  subjectRefs.current.length = availableSubjects.length;

  const isCurrentSaved = Boolean(
    brief && savedBriefs.some((s) => s.brief_id === brief.id)
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    writeStorage("exampulse_theme", theme);
  }, [theme]);

  const scrollResultsOnMobile = () => {
    if (window.innerWidth >= 768) return;
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  const focusResultsRegion = () => {
    window.requestAnimationFrame(() => {
      resultsRef.current?.focus({ preventScroll: true });
    });
  };

  const scrollToPickerTop = () => {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    const activeIdx = EXAMS.findIndex((e) => e.id === exam);
    if (activeIdx >= 0) {
      examRefs.current[activeIdx]?.focus({ preventScroll: true });
    }
  };

  const resetActionStates = () => {
    setError(null);
    setFailedBriefId(null);
    setActionError(null);
    setCopied(false);
    setCopyStatus("");
    setCopyFallbackUrl(null);
    setFeedbackSent(null);
  };

  const updateBriefQueryParam = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) {
      url.searchParams.set("brief", id);
    } else {
      url.searchParams.delete("brief");
    }
    window.history.replaceState({}, "", url.toString());
  };

  const abortActiveRequest = () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
  };

  const loadBriefById = (sharedId: string, focusOnComplete = false) => {
    abortActiveRequest();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    setLoading(true);
    resetActionStates();

    fetchSharedBrief(sharedId, controller.signal)
      .then((data) => {
        setBrief(data);
        setExam(data.exam);
        setSubject(data.subject);
        if (focusOnComplete) focusResultsRegion();
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setFailedBriefId(sharedId);
        setError(
          err instanceof Error
            ? err.message
            : "Could not open this shared brief. Check the link or generate a new brief."
        );
      })
      .finally(() => {
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
          setLoading(false);
        }
      });
  };

  const refreshSavedBriefs = async () => {
    setLoadingSaved(true);
    setSavedError(null);
    try {
      setSavedBriefs(await fetchSavedBriefs());
    } catch {
      setSavedError(
        "Could not load your saved briefs. Retry or generate a new brief."
      );
    } finally {
      setLoadingSaved(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoadingSaved(true);
    fetchSavedBriefs()
      .then((items) => {
        if (!active) return;
        setSavedBriefs(items);
        setSavedError(null);
      })
      .catch(() => {
        if (!active) return;
        setSavedError(
          "Could not load your saved briefs. Retry or generate a new brief."
        );
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });

    return () => {
      active = false;
      abortActiveRequest();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const sharedId = new URLSearchParams(window.location.search).get("brief");
      if (sharedId) {
        loadBriefById(sharedId);
      } else {
        abortActiveRequest();
        setLoading(false);
        setBrief(null);
        resetActionStates();
      }
    };

    const initialId = new URLSearchParams(window.location.search).get("brief");
    if (initialId) loadBriefById(initialId);

    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      abortActiveRequest();
    };
  }, []);

  const handleResetHome = () => {
    abortActiveRequest();
    setActiveTab("brief");
    setLoading(false);
    setBrief(null);
    resetActionStates();
    updateBriefQueryParam(null);
  };

  const handleSelectExam = (nextExam: ExamId) => {
    abortActiveRequest();
    setLoading(false);
    setExam(nextExam);
    writeStorage("exampulse_last_exam", nextExam);
    const nextConfig = EXAMS.find((e) => e.id === nextExam);
    if (nextConfig && !nextConfig.subjects.includes(subject)) {
      setSubject(nextConfig.subjects[0]);
      writeStorage("exampulse_last_subject", nextConfig.subjects[0]);
    }
    setError(null);
    setFailedBriefId(null);
    setActionError(null);
  };

  const handleSelectSubject = (nextSubject: string) => {
    abortActiveRequest();
    setLoading(false);
    setSubject(nextSubject);
    writeStorage("exampulse_last_subject", nextSubject);
    setError(null);
    setFailedBriefId(null);
    setActionError(null);
  };

  const handleRadioKeyDown = <T,>(
    e: KeyboardEvent<HTMLButtonElement>,
    items: T[],
    currentIndex: number,
    onSelect: (item: T) => void,
    refs: Array<HTMLButtonElement | null>
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    onSelect(items[nextIndex]);
    refs[nextIndex]?.focus();
  };

  const handleGenerate = async () => {
    abortActiveRequest();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    window.mindcase?.start?.();
    setLoading(true);
    resetActionStates();
    scrollResultsOnMobile();

    try {
      const data = await generateBrief(
        { exam, subject, window: "24h" },
        controller.signal
      );
      setBrief(data);
      window.mindcase?.finish?.();
      updateBriefQueryParam(data.id);
      focusResultsRegion();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to ExamPulse. Check your internet connection and try again."
      );
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleLoadDemo = () => {
    abortActiveRequest();
    setLoading(false);
    resetActionStates();
    updateBriefQueryParam(null);
    setBrief(buildDemoBrief(exam, subject));
    scrollResultsOnMobile();
    focusResultsRegion();
  };

  const handleShare = async () => {
    if (!brief || brief.generation_mode === "demo") return;
    const shareUrlObj = new URL(window.location.href);
    shareUrlObj.searchParams.set("brief", brief.id);
    const shareUrl = shareUrlObj.toString();

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setCopyFallbackUrl(null);
      setCopyStatus("Share link copied to clipboard.");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        setCopyStatus("");
      }, 2500);
    } catch {
      setCopyFallbackUrl(shareUrl);
      setCopyStatus(
        "Clipboard unavailable. Copy the share link from the text field."
      );
    }
  };

  const handleFeedback = async (choice: "up" | "down") => {
    if (
      !brief ||
      brief.generation_mode === "demo" ||
      submittingFeedback ||
      feedbackSent !== null
    ) {
      return;
    }
    const targetBriefId = brief.id;
    setSubmittingFeedback(true);
    setActionError(null);
    try {
      await submitFeedback(targetBriefId, choice === "up" ? 1 : -1);
      if (activeBriefIdRef.current === targetBriefId) setFeedbackSent(choice);
    } catch (err) {
      if (activeBriefIdRef.current === targetBriefId) {
        setActionError(
          err instanceof Error
            ? err.message
            : "Could not submit feedback. Please try again."
        );
      }
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleToggleSave = async () => {
    if (
      !brief ||
      brief.generation_mode === "demo" ||
      saving ||
      removingId === brief.id
    ) {
      return;
    }
    const targetBriefId = brief.id;
    setSaving(true);
    setActionError(null);
    try {
      if (isCurrentSaved) {
        await removeSavedBrief(targetBriefId);
        setSavedBriefs((prev) =>
          prev.filter((s) => s.brief_id !== targetBriefId)
        );
      } else {
        await saveBrief(targetBriefId);
        try {
          const updated = await fetchSavedBriefs();
          setSavedBriefs(updated);
          setSavedError(null);
        } catch {
          setSavedBriefs((prev) => [
            {
              brief_id: targetBriefId,
              exam: brief.exam,
              subject: brief.subject,
              title: brief.title,
              saved_at: new Date().toISOString(),
            },
            ...prev.filter((s) => s.brief_id !== targetBriefId),
          ]);
        }
      }
    } catch (err) {
      if (activeBriefIdRef.current === targetBriefId) {
        setActionError(
          err instanceof Error
            ? err.message
            : "Could not save this brief. Check your connection and try again."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveSavedFromList = async (briefId: string) => {
    if (removingId === briefId || (saving && brief?.id === briefId)) return;
    const removedItem =
      savedBriefs.find((s) => s.brief_id === briefId) ?? null;
    setRemovingId(briefId);
    setSavedError(null);
    try {
      await removeSavedBrief(briefId);
      setSavedBriefs((prev) => prev.filter((s) => s.brief_id !== briefId));
      if (removedItem) setLastRemoved(removedItem);
    } catch (err) {
      setSavedError(
        err instanceof Error
          ? err.message
          : "Could not remove this saved brief. Try again."
      );
    } finally {
      setRemovingId((curr) => (curr === briefId ? null : curr));
    }
  };

  const handleUndoRemove = async () => {
    if (!lastRemoved) return;
    const item = lastRemoved;
    setLastRemoved(null);
    setSavedError(null);
    try {
      await saveBrief(item.brief_id);
      setSavedBriefs((prev) => [
        item,
        ...prev.filter((s) => s.brief_id !== item.brief_id),
      ]);
    } catch (err) {
      setSavedError(
        err instanceof Error
          ? err.message
          : "Could not restore this saved brief. Try again."
      );
    }
  };

  const handleOpenSaved = (briefId: string) => {
    updateBriefQueryParam(briefId);
    loadBriefById(briefId, true);
    scrollResultsOnMobile();
  };

  return (
    <div className="min-h-screen bg-[var(--ep-bg)] text-[var(--ep-text)]">
      <Header
        theme={theme}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "dark" ? "light" : "dark"))
        }
        onResetHome={handleResetHome}
      />

      <main className="isolate mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        {activeTab === "resources" ? (
          <ResourcesSection />
        ) : (
          <>
            <h1 className="text-[30px] font-bold leading-tight tracking-tight text-[var(--ep-text)]">
              Stop scrolling. Start preparing.
            </h1>

        <div className="mt-8 grid grid-cols-1 items-start gap-8 md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_360px]">
          <div className="space-y-7">
            <div>
              <span className="block text-sm font-bold text-[var(--ep-text)]">
                Exam
              </span>
              <div
                role="radiogroup"
                aria-label="Select examination"
                className="mt-3 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
              >
                {EXAMS.map((item, idx) => {
                  const active = exam === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        examRefs.current[idx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => handleSelectExam(item.id)}
                      onKeyDown={(e) =>
                        handleRadioKeyDown(
                          e,
                          EXAMS.map((x) => x.id),
                          idx,
                          handleSelectExam,
                          examRefs.current
                        )
                      }
                      className={`flex min-h-[60px] flex-col items-start justify-center border px-4 py-3.5 text-left transition-colors ${
                        active
                          ? "striped-shadow-sm border-[var(--ep-accent)] bg-[var(--ep-box)] text-[var(--ep-text)]"
                          : "border-[var(--ep-border)] bg-[var(--ep-box)] text-[var(--ep-text)] hover:border-[var(--ep-muted)]"
                      }`}
                    >
                      <span className="text-sm font-semibold">{item.name}</span>
                      <span className="mt-0.5 text-xs font-normal text-[var(--ep-muted)]">
                        {item.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-bold text-[var(--ep-text)]">
                Subject
              </span>
              <div
                role="radiogroup"
                aria-label="Select subject"
                className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                {availableSubjects.map((subj, idx) => {
                  const active = subject === subj;
                  const tabStop =
                    active || (!availableSubjects.includes(subject) && idx === 0);
                  return (
                    <button
                      key={subj}
                      ref={(el) => {
                        subjectRefs.current[idx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={tabStop ? 0 : -1}
                      onClick={() => handleSelectSubject(subj)}
                      onKeyDown={(e) =>
                        handleRadioKeyDown(
                          e,
                          availableSubjects,
                          idx,
                          handleSelectSubject,
                          subjectRefs.current
                        )
                      }
                      className={`flex min-h-[60px] items-center border px-4 py-4 text-left text-sm font-semibold transition-colors ${
                        active
                          ? "border-[var(--ep-accent)] bg-[var(--ep-tint)] text-[var(--ep-text)]"
                          : "border-[var(--ep-border)] bg-[var(--ep-box)] text-[var(--ep-text)] hover:border-[var(--ep-muted)]"
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside
            aria-label="Brief generator and saved briefs"
            className="space-y-6"
          >
            <div className="striped-shadow-lg mr-3 border border-[var(--ep-border)] bg-[var(--ep-box)] p-6 md:mr-0">
              <span className="block text-sm font-semibold text-[var(--ep-muted)]">
                Your brief
              </span>
              <p className="mt-2 text-xl font-extrabold tracking-tight text-[var(--ep-text)]">
                {displayExamName}, {subject}
              </p>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center bg-[var(--ep-accent)] px-5 py-3 text-base font-bold text-[var(--ep-accent-text)] transition-colors hover:bg-[var(--ep-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Generating brief..." : "Generate today's brief"}
              </button>

              <div className="mt-3.5 text-center">
                <button
                  type="button"
                  onClick={handleLoadDemo}
                  disabled={loading}
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ep-muted)] underline underline-offset-4 hover:text-[var(--ep-text)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Preview demo brief
                </button>
              </div>
            </div>

            <SavedBriefsList
              items={savedBriefs}
              activeBriefId={brief?.id}
              loading={loadingSaved}
              error={savedError}
              removingId={removingId}
              lastRemoved={lastRemoved}
              onRetry={refreshSavedBriefs}
              onOpen={handleOpenSaved}
              onRemove={handleRemoveSavedFromList}
              onUndoRemove={handleUndoRemove}
            />
          </aside>
        </div>

        <div className="sr-only" aria-live="polite">
          {brief ? `Loaded ${brief.title}` : ""}
        </div>
        <div className="sr-only" aria-live="polite">
          {copyStatus}
        </div>

        <BriefResults
          resultsRef={resultsRef}
          examName={displayExamName}
          subject={subject}
          showGuide={showGuide}
          loading={loading}
          error={error}
          brief={brief}
          isCurrentSaved={isCurrentSaved}
          saving={saving}
          removingId={removingId}
          copied={copied}
          copyFallbackUrl={copyFallbackUrl}
          actionError={actionError}
          feedbackSent={feedbackSent}
          submittingFeedback={submittingFeedback}
          onGenerate={handleGenerate}
          onPreviewDemo={handleLoadDemo}
          onDismissGuide={() => {
            setShowGuide(false);
            writeStorage("exampulse_hide_guide", "true");
          }}
          onCancelLoading={() => {
            abortActiveRequest();
            setLoading(false);
          }}
          onRetryError={
            failedBriefId ? () => loadBriefById(failedBriefId) : handleGenerate
          }
          onToggleSave={handleToggleSave}
          onShare={handleShare}
          onFeedback={handleFeedback}
          onBackToPicker={scrollToPickerTop}
        />
          </>
        )}
      </main>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Award, Check, CheckCircle2, HelpCircle, RotateCcw, Share2, XCircle } from "lucide-react";
import { decodeHtmlEntities } from "../lib/html";
import type { McqQuestion } from "../types/brief";

interface McqSectionProps {
  questions: McqQuestion[];
  briefTitle?: string;
  onQuizComplete?: (score: number, total: number) => void;
}

export function McqSection({
  questions,
  briefTitle,
  onQuizComplete,
}: McqSectionProps) {
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [copiedScore, setCopiedScore] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const [fallbackScoreText, setFallbackScoreText] = useState<string | null>(
    null
  );
  const completedRef = useRef(false);
  const copyTimerRef = useRef<number | null>(null);

  const answeredCount = Object.keys(selected).length;
  const correctCount = questions.reduce((acc, q) => {
    return selected[q.id] === q.answer_index ? acc + 1 : acc;
  }, 0);

  const allAnswered = questions.length > 0 && answeredCount === questions.length;
  const scoreLabel =
    correctCount > 0
      ? `${correctCount}/${questions.length} Correct`
      : `0/${questions.length} Wrong`;

  useEffect(() => {
    if (allAnswered && !completedRef.current) {
      completedRef.current = true;
      onQuizComplete?.(correctCount, questions.length);
    }
  }, [allAnswered, correctCount, questions.length, onQuizComplete]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (questions.length === 0) {
    return null;
  }

  const handleCopyScore = async () => {
    const text = `ExamPulse Practice Check${briefTitle ? ` (${briefTitle})` : ""}: I scored ${correctCount}/${questions.length}!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScore(true);
      setFallbackScoreText(null);
      setLiveStatus("Score copied to clipboard.");
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedScore(false), 2500);
    } catch {
      setFallbackScoreText(text);
      setLiveStatus("Clipboard unavailable. Copy your score from the text field.");
    }
  };

  return (
    <section
      aria-labelledby="mcq-heading"
      className="border border-[var(--ep-border)] bg-[var(--ep-box)] p-5"
    >
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ep-border)] pb-3">
        <div className="flex items-center gap-2">
          <HelpCircle
            className="h-4 w-4 text-[var(--ep-accent)]"
            aria-hidden="true"
          />
          <h2
            id="mcq-heading"
            className="text-[18px] font-semibold text-[var(--ep-text)]"
          >
            Practice Check ({questions.length}{" "}
            {questions.length === 1 ? "Question" : "Questions"})
          </h2>
        </div>
        {answeredCount > 0 && (
          <span className="border border-[var(--ep-accent)] bg-[var(--ep-tint)] px-3 py-1 font-mono text-[13px] font-medium tabular-nums text-[var(--ep-accent)]">
            Score: {correctCount}/{questions.length}
          </span>
        )}
      </div>

      {/* Segmented question progress strip */}
      <div
        aria-hidden="true"
        className="mt-3 grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))`,
        }}
      >
        {questions.map((q) => {
          const chosen = selected[q.id];
          const color =
            chosen === undefined
              ? "bg-[var(--ep-bg)] border-[var(--ep-border)]"
              : chosen === q.answer_index
                ? "bg-[var(--ep-ok)] border-[var(--ep-ok)]"
                : "bg-[var(--ep-err)] border-[var(--ep-err)]";
          return (
            <span
              key={q.id}
              className={`block h-1.5 border transition-colors duration-150 ${color}`}
            />
          );
        })}
      </div>

      <div className="mt-4 space-y-6">
        {questions.map((q, qIdx) => {
          const chosen = selected[q.id];
          const isAnswered = chosen !== undefined;
          const labelId = `mcq-q-${q.id}`;

          return (
            <div key={q.id} className="space-y-3">
              <p
                id={labelId}
                className="text-base font-semibold leading-[1.6] text-[var(--ep-text)]"
              >
                Q{qIdx + 1}. {decodeHtmlEntities(q.question_text)}
              </p>

              <div role="group" aria-labelledby={labelId} className="grid gap-2">
                {q.options.map((opt, oIdx) => {
                  const isChosen = chosen === oIdx;
                  const isCorrect = q.answer_index === oIdx;

                  let style =
                    "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-text)] hover:border-[var(--ep-accent)]";
                  if (isAnswered) {
                    if (isCorrect) {
                      style =
                        "border-[var(--ep-ok)] bg-[var(--ep-ok-tint)] text-[var(--ep-text)] font-medium";
                    } else if (isChosen) {
                      style =
                        "border-[var(--ep-err)] bg-[var(--ep-err-tint)] text-[var(--ep-text)]";
                    } else {
                      style =
                        "border-[var(--ep-border)] bg-[var(--ep-bg)] text-[var(--ep-muted)]";
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      aria-disabled={isAnswered}
                      onClick={() => {
                        if (isAnswered) return;
                        setSelected((prev) => ({ ...prev, [q.id]: oIdx }));
                        setLiveStatus(
                          q.answer_index === oIdx
                            ? `Question ${qIdx + 1}: Correct. ${decodeHtmlEntities(q.explanation)}`
                            : `Question ${qIdx + 1}: Incorrect. ${decodeHtmlEntities(q.explanation)}`
                        );
                      }}
                      className={`flex min-h-[44px] items-center justify-between gap-3 border px-3.5 py-2.5 text-left text-base font-normal leading-[1.6] transition-colors duration-150 ${
                        isAnswered
                          ? "cursor-default"
                          : "motion-safe:active:scale-[0.995]"
                      } ${style}`}
                    >
                      <span>{decodeHtmlEntities(opt)}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2
                          className="ep-pop h-4 w-4 shrink-0 text-[var(--ep-ok)]"
                          aria-hidden="true"
                        />
                      )}
                      {isAnswered && isChosen && !isCorrect && (
                        <XCircle
                          className="ep-pop h-4 w-4 shrink-0 text-[var(--ep-err)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="ep-reveal border border-[var(--ep-border)] bg-[var(--ep-bg)] p-3 text-xs leading-relaxed text-[var(--ep-muted)]">
                  <span className="font-semibold text-[var(--ep-text)]">
                    Explanation:{" "}
                  </span>
                  {decodeHtmlEntities(q.explanation)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {allAnswered && (
        <div className="ep-reveal isolate mt-5">
          <div className="striped-shadow-sm space-y-2 border border-[var(--ep-accent)] bg-[var(--ep-box)] px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award
                  className="h-4 w-4 shrink-0 text-[var(--ep-accent)]"
                  aria-hidden="true"
                />
                <p className="font-mono text-[13px] font-medium tabular-nums text-[var(--ep-text)]">
                  {scoreLabel}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelected({});
                    setCopiedScore(false);
                    setFallbackScoreText(null);
                    completedRef.current = false;
                    setLiveStatus("Practice check reset.");
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-[var(--ep-border)] bg-[var(--ep-box)] px-3 py-2 text-xs font-semibold text-[var(--ep-text)] hover:border-[var(--ep-accent)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={handleCopyScore}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-[var(--ep-accent)] bg-[var(--ep-box)] px-3 py-2 text-xs font-semibold text-[var(--ep-accent)] hover:opacity-90"
                >
                  {copiedScore ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Score Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Share Score
                    </>
                  )}
                </button>
              </div>
            </div>

            {fallbackScoreText && (
              <input
                type="text"
                readOnly
                aria-label="Copy your score summary"
                value={fallbackScoreText}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full border border-[var(--ep-border)] bg-[var(--ep-box)] px-2.5 py-1.5 text-xs text-[var(--ep-text)]"
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

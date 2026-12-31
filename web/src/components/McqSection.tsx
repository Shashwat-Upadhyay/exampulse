import { useEffect, useRef, useState } from "react";
import { Award, Check, CheckCircle2, HelpCircle, Share2, XCircle } from "lucide-react";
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
  const completedRef = useRef(false);

  const answeredCount = Object.keys(selected).length;
  const correctCount = questions.reduce((acc, q) => {
    return selected[q.id] === q.answer_index ? acc + 1 : acc;
  }, 0);

  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  useEffect(() => {
    if (allAnswered && !completedRef.current) {
      completedRef.current = true;
      onQuizComplete?.(correctCount, questions.length);
    }
  }, [allAnswered, correctCount, questions.length, onQuizComplete]);

  if (questions.length === 0) {
    return null;
  }

  const handleCopyScore = async () => {
    const text = `ExamPulse Practice Check${briefTitle ? ` (${briefTitle})` : ""}: I scored ${correctCount}/${questions.length}!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScore(true);
      setTimeout(() => setCopiedScore(false), 2500);
    } catch {
      window.prompt("Copy your score:", text);
    }
  };

  return (
    <section
      aria-labelledby="mcq-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 id="mcq-heading" className="text-base font-bold text-slate-900">
            Practice Check ({questions.length}{" "}
            {questions.length === 1 ? "Question" : "Questions"})
          </h2>
        </div>
        {answeredCount > 0 && (
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            Score: {correctCount}/{questions.length}
          </span>
        )}
      </div>

      <div className="mt-4 space-y-6">
        {questions.map((q, qIdx) => {
          const chosen = selected[q.id];
          const isAnswered = chosen !== undefined;

          return (
            <div key={q.id} className="space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Q{qIdx + 1}. {decodeHtmlEntities(q.question_text)}
              </p>

              <div className="grid gap-2">
                {q.options.map((opt, oIdx) => {
                  const isChosen = chosen === oIdx;
                  const isCorrect = q.answer_index === oIdx;

                  let style =
                    "border-slate-200 bg-white text-slate-800 hover:border-teal-400 hover:bg-slate-50";
                  if (isAnswered) {
                    if (isCorrect) {
                      style =
                        "border-emerald-500 bg-emerald-50 text-emerald-900 font-medium";
                    } else if (isChosen) {
                      style = "border-rose-400 bg-rose-50 text-rose-900";
                    } else {
                      style = "border-slate-200 bg-slate-50 text-slate-500";
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() =>
                        setSelected((prev) => ({ ...prev, [q.id]: oIdx }))
                      }
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition ${style}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                      )}
                      {isAnswered && isChosen && !isCorrect && (
                        <XCircle
                          className="h-4 w-4 shrink-0 text-rose-600"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">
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
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
            <Award className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>
              Challenge complete: {correctCount}/{questions.length} correct
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyScore}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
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
      )}
    </section>
  );
}

import { EXAMS, type BriefResponse, type ExamId } from "../types/brief";

export function buildDemoBrief(exam: ExamId, subject: string): BriefResponse {
  const now = new Date().toISOString();
  const examName = EXAMS.find((e) => e.id === exam)?.name ?? exam;

  return {
    id: `demo-${exam.toLowerCase()}-${subject.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    exam,
    subject,
    date_window: "24h",
    title: `${examName} Daily Brief: ${subject}`,
    generation_mode: "demo",
    cached: false,
    retrieved_at: now,
    items: [
      {
        id: "demo-item-1",
        headline: `${examName} — ${subject} Policy & Regulatory Update (Demo)`,
        what_happened:
          "Demo excerpt: Official authorities published updated implementation guidelines and compliance timelines for the current cycle.",
        why_it_matters: `Relevant to ${examName} (${subject}) syllabus preparation and current affairs linkage.`,
        exam,
        subject,
        syllabus_tags: [examName, subject],
        prelims_facts: [
          "In Live mode, every factual item is grounded in verified source search and selective article extraction.",
          "Publication dates are preserved verbatim or marked as not provided.",
        ],
        mains_angle: `Evaluate the institutional impact of recent ${subject} developments for ${examName}.`,
        source_title: "Demo Source — Sample Official Placeholder",
        source_url: "https://pib.gov.in",
        source_domain: "pib.gov.in",
        publisher: "Demo Placeholder",
        published_at: "date not provided",
        fetched_at: now,
        verification_status: "excerpt_only",
      },
    ],
    questions: [
      {
        id: "demo-q-1",
        question_type: "prelims_mcq",
        question_text: `Sample Practice Check (${examName} — ${subject}): How does ExamPulse handle missing publication dates in live source results?`,
        options: [
          "Labels them explicitly as 'Publication date not provided'",
          "Replaces them with today's date",
          "Generates a random date using AI",
          "Hides the source link",
        ],
        answer_index: 0,
        explanation:
          "ExamPulse never invents publication dates; undated sources are explicitly labelled.",
      },
    ],
    videos: [],
  };
}

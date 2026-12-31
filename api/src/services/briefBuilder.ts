import { EXAM_CONFIGS } from "../config/exams";
import { decodeHtmlEntities } from "../lib/html";
import type {
  BriefItem,
  BriefResponse,
  DateWindow,
  ExamId,
  McqQuestion,
  NormalizedSource,
  YouTubeResource,
} from "../types/domain";

interface ExtractedShape {
  headline?: string;
  summary?: string;
  key_facts?: string[] | string;
  published_date?: string;
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);
}

export function getSyllabusTagsForExamSubject(
  exam: ExamId,
  subject: string
): string[] {
  const cfg = EXAM_CONFIGS[exam];
  const subjectTags = cfg?.syllabusMappings[subject];
  if (subjectTags && subjectTags.length > 0) {
    return [cfg.name, ...subjectTags];
  }
  return [cfg?.name ?? exam, subject];
}

export function buildExamRelevanceText(exam: ExamId, subject: string): string {
  const cfg = EXAM_CONFIGS[exam];
  const tags = cfg?.syllabusMappings[subject]?.join(", ") || subject;
  return `${cfg?.name ?? exam} (${subject}): Relevant to ${tags}.`;
}

export function buildMainsAngle(exam: ExamId, subject: string): string {
  const cfg = EXAM_CONFIGS[exam];
  return `Analyze the policy, regulatory, or institutional implications of this development for ${cfg?.name ?? exam} (${subject}).`;
}

export function buildDeterministicBrief(params: {
  exam: ExamId;
  subject: string;
  window: DateWindow;
  sources: NormalizedSource[];
  videos?: YouTubeResource[];
}): BriefResponse {
  const { exam, subject, window, sources, videos = [] } = params;
  const nowIso = new Date().toISOString();
  const syllabusTags = getSyllabusTagsForExamSubject(exam, subject);

  const items: BriefItem[] = sources.map((src) => {
    let extracted: ExtractedShape | null = null;
    if (src.extracted_json) {
      try {
        extracted = JSON.parse(src.extracted_json) as ExtractedShape;
      } catch {
        extracted = null;
      }
    }

    const baseText = decodeHtmlEntities(
      extracted?.summary?.trim() || src.excerpt.trim()
    );
    const sentences = splitSentences(baseText);

    const facts: string[] = [];
    if (Array.isArray(extracted?.key_facts)) {
      for (const f of extracted.key_facts.slice(0, 3)) {
        if (typeof f === "string" && f.trim()) {
          facts.push(decodeHtmlEntities(f.trim()));
        }
      }
    }
    if (facts.length === 0) {
      for (const s of sentences.slice(0, 2)) {
        facts.push(s);
      }
    }

    const publishedAt =
      src.published_at && src.published_at !== "date not provided"
        ? src.published_at
        : extracted?.published_date?.trim() || "date not provided";

    return {
      id: src.id,
      headline: decodeHtmlEntities(extracted?.headline?.trim() || src.title),
      what_happened:
        baseText ||
        "Excerpt not available from source; open the primary source link for full details.",
      why_it_matters: buildExamRelevanceText(exam, subject),
      exam,
      subject,
      syllabus_tags: syllabusTags,
      prelims_facts: facts,
      mains_angle: buildMainsAngle(exam, subject),
      source_title: src.title,
      source_url: src.url,
      source_domain: src.domain,
      publisher: src.publisher,
      published_at: publishedAt,
      fetched_at: src.fetched_at,
      verification_status: src.verification_status,
    };
  });

  const questions = buildQuestionsFromItems(exam, subject, items);

  return {
    id: crypto.randomUUID(),
    exam,
    subject,
    date_window: window,
    title: `${EXAM_CONFIGS[exam]?.name ?? exam} Daily Brief: ${subject}`,
    generation_mode: "excerpt_deterministic",
    cached: false,
    retrieved_at: nowIso,
    items,
    questions,
    videos,
  };
}

export function buildQuestionsFromItems(
  exam: ExamId,
  subject: string,
  items: BriefItem[]
): McqQuestion[] {
  const cfg = EXAM_CONFIGS[exam];
  const otherSubjects = (cfg?.subjects ?? []).filter((s) => s !== subject);

  return items
    .filter((item) => item.prelims_facts.length > 0)
    .slice(0, 5)
    .map((item, idx) => {
      const primaryFact = item.prelims_facts[0];
      const d1 = otherSubjects[0] ?? "General Awareness";
      const d2 = otherSubjects[1] ?? "Static Theory";
      const d3 = otherSubjects[2] ?? "Unrelated Domain";

      return {
        id: `q-${item.id}-${idx}`,
        question_type: "prelims_mcq",
        question_text: `With reference to "${item.headline}", which ${cfg?.name ?? exam} subject and source context aligns with: "${primaryFact}"?`,
        options: [
          `${subject} — ${item.source_domain}`,
          `${d1} — unrelated source`,
          `${d2} — unrelated source`,
          `${d3} — unrelated source`,
        ],
        answer_index: 0,
        explanation: `Grounded in ${item.source_domain} (${item.published_at}): ${item.source_url}`,
        source_url: item.source_url,
      };
    });
}

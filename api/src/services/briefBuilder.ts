import { EXAM_CONFIGS } from "../config/exams";
import { cleanSourceText } from "../lib/html";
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

const NON_SELF_CONTAINED_START =
  /^(?:However|Meanwhile|Moreover|Furthermore|Additionally|Therefore|Thus|Hence|But|And|Or|It|This|That|These|Those|He|She|They|Such)\b/i;

const BOILERPLATE_PATTERN =
  /\b(?:subscribe|sign in|log in|cookie|privacy policy|terms of use|read more|click here|all rights reserved|follow us|newsletter)\b/i;

const FIGURE_PATTERN =
  /\d+(?:\.\d+)?\s*(?:%|percent|crore|lakh|billion|million|trillion|bps|basis points|rs\.?|inr|₹|\$)|\b(?:rs\.?|inr|₹|\$)\s*\d+|\b(?:19|20)\d{2}\b|\d/i;

const DECISION_VERB_PATTERN =
  /\b(?:approved|launched|announced|notified|amended|revised|signed|increased|reduced|cut|hiked|maintained|kept|set|constituted|directed|mandated|released|passed|enacted|imposed|exempted|allocated|signed|ratified|introduced|banned|extended)\b/i;

const TEMPLATE_WHY_IT_MATTERS_PATTERNS = [
  /^.+?\(.+?\):\s*Relevant to .+\.$/i,
  /^Relevant to .+ syllabus preparation and current affairs linkage\.$/i,
];

const TEMPLATE_MAINS_ANGLE_PATTERNS = [
  /^Analyze the policy, regulatory, or institutional implications of this development for .+\.$/i,
  /^Evaluate the institutional impact of recent .+ developments for .+\.$/i,
];

export function isTemplateAnalysisText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return TEMPLATE_WHY_IT_MATTERS_PATTERNS.some((p) => p.test(trimmed));
}

export function isTemplateAnalyticalAngle(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return TEMPLATE_MAINS_ANGLE_PATTERNS.some((p) => p.test(trimmed));
}

export function splitSentences(text: string): string[] {
  const cleaned = cleanSourceText(text);
  if (!cleaned) return [];

  // Temporarily protect common abbreviations and decimal dots
  const protectedText = cleaned
    .replace(/\b(Rs|Dr|Mr|Mrs|Ms|Prof|No|St|vs|approx|e\.g|i\.e|U\.S|U\.K)\./gi, "$1__DOT__")
    .replace(/(\d)\.(\d)/g, "$1__DOT__$2");

  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/__DOT__/g, ".").trim())
    .filter((s) => s.length > 0);
}

export function isCompleteSelfContainedSentence(sentence: string): boolean {
  const s = cleanSourceText(sentence);
  if (s.length < 35 || s.length > 280) return false;
  if (!/^[A-Z0-9₹$]/.test(s)) return false;
  if (!/[.!?]$/.test(s)) return false;
  if (/(?:\.{2,}|…|etc\.)$/i.test(s)) return false;
  if (NON_SELF_CONTAINED_START.test(s)) return false;
  if (BOILERPLATE_PATTERN.test(s)) return false;
  const wordCount = s.split(/\s+/).length;
  if (wordCount < 6) return false;
  return true;
}

export function extractCompleteKeyFacts(
  text: string,
  extractedFacts?: string[]
): string[] {
  const candidates: string[] = [];
  if (Array.isArray(extractedFacts)) {
    for (const raw of extractedFacts) {
      if (typeof raw === "string") {
        const cleaned = cleanSourceText(raw);
        if (isCompleteSelfContainedSentence(cleaned)) {
          candidates.push(cleaned);
        }
      }
    }
  }

  for (const s of splitSentences(text)) {
    if (isCompleteSelfContainedSentence(s) && !candidates.includes(s)) {
      candidates.push(s);
    }
  }

  if (candidates.length === 0) return [];

  const scored = candidates.map((sentence, idx) => {
    let score = 0;
    if (FIGURE_PATTERN.test(sentence)) score += 3;
    if (DECISION_VERB_PATTERN.test(sentence)) score += 2;
    return { sentence, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, 3).map((entry) => entry.sentence);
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

export function buildExamRelevanceText(_exam: ExamId, _subject: string): string {
  return "";
}

export function buildMainsAngle(_exam: ExamId, _subject: string): string {
  return "";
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

    const baseText = cleanSourceText(
      extracted?.summary?.trim() || src.excerpt.trim()
    );
    const rawFacts = Array.isArray(extracted?.key_facts)
      ? extracted.key_facts
      : undefined;
    const facts = extractCompleteKeyFacts(baseText, rawFacts);

    const publishedAt =
      src.published_at && src.published_at !== "date not provided"
        ? src.published_at
        : extracted?.published_date?.trim() || "date not provided";

    const cleanTitle = cleanSourceText(src.title, { isTitle: true });

    return {
      id: src.id,
      headline: cleanSourceText(extracted?.headline?.trim() || cleanTitle, {
        isTitle: true,
      }),
      what_happened:
        baseText ||
        "Excerpt not available from source; open the primary source link for full details.",
      why_it_matters: "",
      exam,
      subject,
      syllabus_tags: syllabusTags,
      prelims_facts: facts,
      mains_angle: "",
      source_title: cleanTitle,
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

/**
 * Sanitizes a cached or persisted BriefResponse so older Redis/D1 entries
 * receive the same text cleaning, key-fact filtering, template removal, and
 * factual MCQ rules.
 */
export function sanitizeBriefResponse(brief: BriefResponse): BriefResponse {
  const items: BriefItem[] = brief.items.map((item) => {
    const whatHappened = cleanSourceText(item.what_happened);
    const headline = cleanSourceText(item.headline, { isTitle: true });
    const sourceTitle = cleanSourceText(item.source_title, { isTitle: true });
    const facts = extractCompleteKeyFacts(whatHappened, item.prelims_facts);
    const whyItMatters = isTemplateAnalysisText(item.why_it_matters)
      ? ""
      : cleanSourceText(item.why_it_matters);
    const mainsAngle = isTemplateAnalyticalAngle(item.mains_angle)
      ? ""
      : cleanSourceText(item.mains_angle);

    return {
      ...item,
      headline,
      what_happened: whatHappened,
      why_it_matters: whyItMatters,
      prelims_facts: facts,
      mains_angle: mainsAngle,
      source_title: sourceTitle,
    };
  });

  const hasLegacyPlaceholderMcqs = brief.questions.some((q) =>
    q.options.some((opt) => /unrelated source|unrelated domain/i.test(opt))
  );

  const questions =
    hasLegacyPlaceholderMcqs || brief.questions.length === 0
      ? buildQuestionsFromItems(brief.exam, brief.subject, items)
      : brief.questions.map((q) => ({
          ...q,
          question_text: cleanSourceText(q.question_text),
          options: q.options.map((opt) => cleanSourceText(opt)),
          explanation: cleanSourceText(q.explanation),
        }));

  return {
    ...brief,
    title: cleanSourceText(brief.title, { isTitle: true }),
    items,
    questions,
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithCorrectIndex(
  correct: string,
  distractors: string[],
  seedStr: string
): { options: string[]; answer_index: number } {
  const pool = [correct, ...distractors.slice(0, 3)];
  let seed = hashSeed(seedStr);
  const indexed = pool.map((val, idx) => ({ val, isCorrect: idx === 0 }));

  for (let i = indexed.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  const answer_index = indexed.findIndex((entry) => entry.isCorrect);
  return {
    options: indexed.map((entry) => entry.val),
    answer_index: answer_index >= 0 ? answer_index : 0,
  };
}

const BODY_CATEGORIES: Array<{
  category: string;
  members: string[];
}> = [
  {
    category: "financial_regulator",
    members: ["RBI", "SEBI", "NABARD", "IRDAI", "PFRDA", "NPCI"],
  },
  {
    category: "ministry",
    members: [
      "Ministry of Finance",
      "Ministry of Agriculture",
      "Ministry of Defence",
      "Ministry of Commerce and Industry",
      "Ministry of Home Affairs",
      "Ministry of Electronics and IT",
    ],
  },
  {
    category: "constitutional_or_statutory",
    members: [
      "Election Commission",
      "Finance Commission",
      "Supreme Court",
      "CAG",
      "UPSC",
      "NITI Aayog",
    ],
  },
  {
    category: "science_and_defence",
    members: ["ISRO", "DRDO", "BARC", "CSIR", "HAL"],
  },
  {
    category: "multilateral",
    members: ["IMF", "World Bank", "WTO", "WHO", "ADB", "UNESCO"],
  },
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tryBuildRateQuestion(
  item: BriefItem,
  sentences: string[]
): McqQuestion | null {
  for (const sentence of sentences) {
    const match = sentence.match(
      /\b(\d{1,2}(?:\.\d{1,2})?)\s*(%|percent)(?=\s|$|[.,;:!?)\]])/i
    );
    if (!match) continue;

    const fullMatch = match[0];
    const num = Number.parseFloat(match[1]);
    const unit = match[2];
    if (!Number.isFinite(num) || num <= 0 || num > 100) continue;

    const decimals = match[1].includes(".")
      ? match[1].split(".")[1].length
      : 0;
    const formatPct = (v: number) =>
      `${v.toFixed(decimals)}${unit === "%" ? "%" : ` ${unit}`}`;

    const correct = formatPct(num);
    const deltas = num >= 2 ? [-0.5, 0.5, 1.0, 1.5, -1.0] : [0.25, 0.5, 1.0, 1.5];
    const distractors: string[] = [];
    for (const d of deltas) {
      const candidate = Number((num + d).toFixed(decimals));
      if (candidate > 0 && candidate <= 100) {
        const formatted = formatPct(candidate);
        if (formatted !== correct && !distractors.includes(formatted)) {
          distractors.push(formatted);
        }
      }
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) continue;

    const masked = sentence.replace(fullMatch, "____");
    const { options, answer_index } = shuffleWithCorrectIndex(
      correct,
      distractors,
      `${item.id}:${masked}`
    );

    return {
      id: crypto.randomUUID(),
      question_type: "prelims_mcq",
      question_text: `According to the report "${item.headline}", fill in the blank: "${masked}"`,
      options,
      answer_index,
      explanation: `Source (${item.publisher || item.source_domain}): ${sentence}`,
      source_url: item.source_url,
    };
  }
  return null;
}

function tryBuildMonetaryOrBpsQuestion(
  item: BriefItem,
  sentences: string[]
): McqQuestion | null {
  for (const sentence of sentences) {
    const bpsMatch = sentence.match(/\b(\d{1,3})\s*(bps|basis points)\b/i);
    if (bpsMatch) {
      const num = Number.parseInt(bpsMatch[1], 10);
      const unit = bpsMatch[2];
      if (!Number.isFinite(num) || num <= 0) continue;

      const correct = `${num} ${unit}`;
      const distractors = [num + 25, num + 50, Math.max(10, num - 15)]
        .filter((v, idx, arr) => v !== num && arr.indexOf(v) === idx)
        .map((v) => `${v} ${unit}`);
      if (distractors.length < 3) continue;

      const masked = sentence.replace(bpsMatch[0], "____");
      const { options, answer_index } = shuffleWithCorrectIndex(
        correct,
        distractors,
        `${item.id}:${masked}`
      );
      return {
        id: crypto.randomUUID(),
        question_type: "prelims_mcq",
        question_text: `Based on "${item.headline}", complete the statement: "${masked}"`,
        options,
        answer_index,
        explanation: `Source (${item.publisher || item.source_domain}): ${sentence}`,
        source_url: item.source_url,
      };
    }

    const moneyMatch = sentence.match(
      /\b(Rs\.?|INR|₹|\$)\s*([\d,]+(?:\.\d+)?)\s*(crore|lakh|billion|million|trillion)\b/i
    );
    if (moneyMatch) {
      const prefix = moneyMatch[1];
      const rawNum = Number.parseFloat(moneyMatch[2].replace(/,/g, ""));
      const scale = moneyMatch[3];
      if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

      const decimals = moneyMatch[2].includes(".")
        ? moneyMatch[2].split(".")[1].length
        : 0;
      const fmtNum = (v: number) =>
        decimals > 0
          ? v.toFixed(decimals)
          : Math.round(v).toLocaleString("en-IN");
      const sep = prefix === "₹" || prefix === "$" ? "" : " ";
      const correct = `${prefix}${sep}${fmtNum(rawNum)} ${scale}`;

      const multipliers = [0.5, 1.5, 2, 0.75];
      const distractors: string[] = [];
      for (const m of multipliers) {
        const val = Number((rawNum * m).toFixed(decimals));
        if (val > 0) {
          const formatted = `${prefix}${sep}${fmtNum(val)} ${scale}`;
          if (formatted !== correct && !distractors.includes(formatted)) {
            distractors.push(formatted);
          }
        }
        if (distractors.length === 3) break;
      }
      if (distractors.length < 3) continue;

      const masked = sentence.replace(moneyMatch[0], "____");
      const { options, answer_index } = shuffleWithCorrectIndex(
        correct,
        distractors,
        `${item.id}:${masked}`
      );
      return {
        id: crypto.randomUUID(),
        question_type: "prelims_mcq",
        question_text: `With reference to "${item.headline}", what amount is stated in: "${masked}"?`,
        options,
        answer_index,
        explanation: `Source (${item.publisher || item.source_domain}): ${sentence}`,
        source_url: item.source_url,
      };
    }
  }
  return null;
}

function tryBuildYearOrDateQuestion(
  item: BriefItem,
  sentences: string[]
): McqQuestion | null {
  for (const sentence of sentences) {
    const match = sentence.match(/\b((?:19|20)\d{2})\b/);
    if (!match) continue;
    const year = Number.parseInt(match[1], 10);
    if (!Number.isFinite(year)) continue;

    const correct = String(year);
    const distractors = [year - 2, year - 1, year + 1]
      .filter((y) => y >= 1947 && y <= 2035 && String(y) !== correct)
      .map(String);
    if (distractors.length < 3) continue;

    const masked = sentence.replace(match[0], "____");
    const { options, answer_index } = shuffleWithCorrectIndex(
      correct,
      distractors,
      `${item.id}:${masked}`
    );

    return {
      id: crypto.randomUUID(),
      question_type: "prelims_mcq",
      question_text: `According to "${item.headline}", which year fits the blank: "${masked}"?`,
      options,
      answer_index,
      explanation: `Source (${item.publisher || item.source_domain}): ${sentence}`,
      source_url: item.source_url,
    };
  }
  return null;
}

function tryBuildBodyQuestion(
  item: BriefItem,
  sentences: string[],
  fullText: string
): McqQuestion | null {
  for (const sentence of sentences) {
    for (const group of BODY_CATEGORIES) {
      for (const body of group.members) {
        const re = new RegExp(`\\b${escapeRegExp(body)}\\b`);
        if (!re.test(sentence)) continue;

        const distractors = group.members.filter(
          (candidate) =>
            candidate !== body &&
            !new RegExp(`\\b${escapeRegExp(candidate)}\\b`, "i").test(fullText)
        );
        if (distractors.length < 3) continue;

        const masked = sentence.replace(re, "____");
        const { options, answer_index } = shuffleWithCorrectIndex(
          body,
          distractors.slice(0, 3),
          `${item.id}:${masked}`
        );

        return {
          id: crypto.randomUUID(),
          question_type: "prelims_mcq",
          question_text: `In the context of "${item.headline}", which body/institution fills the blank: "${masked}"?`,
          options,
          answer_index,
          explanation: `Source (${item.publisher || item.source_domain}): ${sentence}`,
          source_url: item.source_url,
        };
      }
    }
  }
  return null;
}

export function buildQuestionsFromItems(
  _exam: ExamId,
  _subject: string,
  items: BriefItem[]
): McqQuestion[] {
  const questions: McqQuestion[] = [];

  for (const item of items) {
    if (questions.length >= 5) break;

    const fullText = cleanSourceText(
      [...item.prelims_facts, item.what_happened].join(" ")
    );
    const candidates = [
      ...item.prelims_facts,
      ...splitSentences(item.what_happened),
    ].filter((s) => isCompleteSelfContainedSentence(s));

    if (candidates.length === 0) continue;

    const q =
      tryBuildRateQuestion(item, candidates) ??
      tryBuildMonetaryOrBpsQuestion(item, candidates) ??
      tryBuildBodyQuestion(item, candidates, fullText) ??
      tryBuildYearOrDateQuestion(item, candidates);

    if (q) {
      questions.push(q);
    }
  }

  return questions;
}

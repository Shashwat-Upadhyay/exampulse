import { z } from "zod";

export const EXAM_IDS = [
  "UPSC",
  "MPSC",
  "CA",
  "Banking",
  "NABARD",
  "RBI",
  "CDS",
  "SSC",
] as const;

export const ExamSchema = z.enum(EXAM_IDS);
export type ExamId = z.infer<typeof ExamSchema>;

export const DateWindowSchema = z.enum(["24h", "7d"]).default("24h");
export type DateWindow = z.infer<typeof DateWindowSchema>;

export const GenerateBriefRequestSchema = z.object({
  exam: ExamSchema,
  subject: z.string().trim().min(2).max(80),
  window: DateWindowSchema.optional().default("24h"),
});

export const FeedbackRequestSchema = z.object({
  rating: z.union([z.literal(1), z.literal(-1)]),
  feedback_text: z.string().trim().max(500).optional(),
});

export const SaveBriefRequestSchema = z.object({
  brief_id: z.string().trim().min(1).max(120),
});

export const StudyProgressRequestSchema = z.object({
  brief_id: z.string().trim().min(1).max(120),
  quiz_score: z.number().int().min(0).max(50),
  quiz_total: z.number().int().min(1).max(50),
});

export interface BriefItem {
  id: string;
  headline: string;
  what_happened: string;
  why_it_matters: string;
  exam: ExamId;
  subject: string;
  syllabus_tags: string[];
  prelims_facts: string[];
  mains_angle: string;
  source_title: string;
  source_url: string;
  source_domain: string;
  publisher: string;
  published_at: string;
  fetched_at: string;
  verification_status: "extracted_verified" | "excerpt_only";
}

export interface YouTubeResource {
  id: string;
  video_id: string;
  title: string;
  url: string;
  channel_name: string;
  published_at: string;
  duration: string;
  topic: string;
}

export interface McqQuestion {
  id: string;
  question_type: "prelims_mcq";
  question_text: string;
  options: string[];
  answer_index: number;
  explanation: string;
  source_url?: string;
}

export interface NormalizedSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  publisher: string;
  published_at: string;
  excerpt: string;
  extracted_json: string | null;
  fetched_at: string;
  verification_status: "extracted_verified" | "excerpt_only";
}

export interface BriefResponse {
  id: string;
  exam: ExamId;
  subject: string;
  date_window: string;
  title: string;
  generation_mode: "excerpt_deterministic" | "shared_ingestion";
  cached: boolean;
  budget_exhausted?: boolean;
  last_updated_at?: string;
  retrieved_at: string;
  items: BriefItem[];
  questions: McqQuestion[];
  videos: YouTubeResource[];
}

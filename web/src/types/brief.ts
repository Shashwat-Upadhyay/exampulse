export type ExamId =
  | "UPSC"
  | "MPSC"
  | "CA"
  | "Banking"
  | "NABARD"
  | "RBI"
  | "CDS"
  | "SSC";

export type SubjectId = string;

export interface ExamOption {
  id: ExamId;
  name: string;
  subtitle: string;
  subjects: string[];
}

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
  publisher?: string;
  published_at: string;
  fetched_at: string;
  verification_status?: "extracted_verified" | "excerpt_only";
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

export interface BriefResponse {
  id: string;
  exam: ExamId;
  subject: string;
  date_window: string;
  title: string;
  generation_mode: "excerpt_deterministic" | "shared_ingestion" | "demo";
  cached: boolean;
  budget_exhausted?: boolean;
  last_updated_at?: string;
  retrieved_at: string;
  items: BriefItem[];
  questions: McqQuestion[];
  videos?: YouTubeResource[];
}

export interface UsageDashboardResponse {
  budget: {
    date: string;
    searchResultsUsed: number;
    searchResultsCap: number;
    extractedPagesUsed: number;
    extractedPagesCap: number;
    youtubeVideosUsed: number;
    youtubeVideosCap: number;
    estimatedSpendUsd: number;
    dailyCapUsd: number;
    emergencyStop: boolean;
    budgetExhausted: boolean;
  };
  todayJob: {
    id: string;
    status: string;
    completed_at: string | null;
  } | null;
  recentLogs: Array<{
    id: string;
    endpoint: string;
    search_query: string | null;
    results_returned: number;
    pages_extracted: number;
    videos_returned: number;
    estimated_charge_usd: number;
    success: number;
    created_at: string;
  }>;
}

export const EXAMS: ExamOption[] = [
  {
    id: "UPSC",
    name: "UPSC CSE",
    subtitle: "Prelims & Mains GS",
    subjects: [
      "Economy",
      "Polity and Governance",
      "Environment",
      "Science and Technology",
      "International Relations",
      "History",
      "Government Schemes",
    ],
  },
  {
    id: "MPSC",
    name: "MPSC Rajyaseva",
    subtitle: "Maharashtra & GS",
    subjects: [
      "Maharashtra Economy",
      "Maharashtra Government Schemes",
      "Maharashtra History",
      "Maharashtra Geography",
      "Indian Polity",
      "General Studies",
    ],
  },
  {
    id: "CA",
    name: "CA (ICAI)",
    subtitle: "Tax, Audit & Corporate Law",
    subjects: [
      "ICAI announcements",
      "GST",
      "Income Tax",
      "Accounting Standards",
      "Auditing",
      "Corporate Laws",
    ],
  },
  {
    id: "Banking",
    name: "Banking",
    subtitle: "IBPS / SBI Awareness",
    subjects: [
      "Banking Awareness",
      "Financial Awareness",
      "RBI developments",
      "Monetary Policy",
      "Digital Banking",
      "Government Financial Schemes",
    ],
  },
  {
    id: "NABARD",
    name: "NABARD",
    subtitle: "ARD & Rural Dev",
    subjects: [
      "Agriculture",
      "Rural Development",
      "Agricultural Finance",
      "Rural Schemes",
      "Food Security",
      "Cooperative Banking",
    ],
  },
  {
    id: "RBI",
    name: "RBI Grade A/B",
    subtitle: "ESI, Finance & Mgmt",
    subjects: [
      "RBI Notifications",
      "Monetary Policy",
      "Financial Stability",
      "Banking Regulations",
      "Indian Economy",
      "Financial Markets",
    ],
  },
  {
    id: "CDS",
    name: "CDS",
    subtitle: "Defence & GS",
    subjects: [
      "Defence",
      "Military Exercises",
      "International Relations",
      "Indian History",
      "Geography",
      "General Awareness",
    ],
  },
  {
    id: "SSC",
    name: "SSC",
    subtitle: "CGL / CHSL GK",
    subjects: [
      "General Awareness",
      "Government Schemes",
      "Science",
      "History",
      "Geography",
      "Important Appointments",
      "Recruitment Notifications",
    ],
  },
];

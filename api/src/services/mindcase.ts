import { SCENARIO_B_BUDGET } from "../config/budget";
import { EXAM_CONFIGS } from "../config/exams";
import { cleanSourceText } from "../lib/html";
import type {
  DateWindow,
  ExamId,
  NormalizedSource,
  YouTubeResource,
} from "../types/domain";

const MINDCASE_BASE_URL = "https://api.mindcase.co";

export interface MindcaseSearchRow {
  query?: string;
  position?: number;
  title?: string;
  url?: string;
  domain?: string;
  excerpt?: string;
  publishedDate?: string | null;
  engine?: string;
  fetchedAt?: string;
}

export interface MindcaseSearchResponse {
  job_id?: string;
  status?: string;
  row_count?: number;
  returned?: number;
  data?: MindcaseSearchRow[];
}

export interface MindcaseExtractResponse {
  job_id?: string;
  status?: string;
  returned?: number;
  data?: Array<{
    url?: string;
    headline?: string;
    summary?: string;
    key_facts?: string[] | string;
    published_date?: string;
  }>;
}

export interface MindcaseYouTubeRow {
  videoId?: string;
  id?: string;
  url?: string;
  videoUrl?: string;
  title?: string;
  channelName?: string;
  publishedAt?: string;
  duration?: string | number;
}

export interface MindcaseYouTubeResponse {
  job_id?: string;
  status?: string;
  returned?: number;
  data?: MindcaseYouTubeRow[];
}

export class MindcaseError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = "mindcase_error") {
    super(message);
    this.name = "MindcaseError";
    this.status = status;
    this.code = code;
  }
}

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidPublishedDate(rawDate: string | null | undefined): string {
  if (!rawDate) return "date not provided";
  const trimmed = rawDate.trim();
  if (!trimmed) return "date not provided";
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return "date not provided";
  // Reject implausible future dates (> 2 days ahead)
  if (parsed > Date.now() + 2 * 24 * 60 * 60 * 1000) {
    return "date not provided";
  }
  return trimmed.slice(0, 10);
}

export function buildExamSearchQuery(exam: ExamId, subject: string): string {
  const cfg = EXAM_CONFIGS[exam];
  const keywordHint = cfg?.searchKeywords[0] ?? `${exam} current affairs`;
  return `${exam} ${subject} ${keywordHint}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function searchMindcaseWeb(params: {
  apiKey: string;
  query: string;
  maxResults?: number;
  window: DateWindow;
}): Promise<{
  sources: NormalizedSource[];
  resultsCount: number;
  estimatedCostUsd: number;
  requestId: string;
}> {
  const maxResults = Math.min(Math.max(params.maxResults ?? 5, 1), 20);
  const freshness = params.window === "24h" ? "day" : "week";
  const requestId = crypto.randomUUID();

  const body = JSON.stringify({
    params: {
      query: [params.query],
      maxResults,
      country: "in",
      freshness,
    },
  });

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetchWithTimeout(
        `${MINDCASE_BASE_URL}/v1/data/web/search/run?wait=true`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${params.apiKey}`,
            "Content-Type": "application/json",
          },
          body,
        }
      );
      if (response.ok || response.status < 500) break;
    } catch (err) {
      if (attempt === 1) {
        throw new MindcaseError(
          err instanceof Error ? err.message : "Mindcase search request failed",
          504,
          "mindcase_timeout"
        );
      }
    }
  }

  if (!response || !response.ok) {
    const status = response?.status ?? 502;
    throw new MindcaseError(
      `Mindcase search failed with status ${status}`,
      status === 429 ? 429 : 502,
      status === 429 ? "mindcase_rate_limited" : "mindcase_upstream_error"
    );
  }

  const payload = (await response.json()) as MindcaseSearchResponse;
  const rows = Array.isArray(payload.data) ? payload.data : [];

  const seenUrls = new Set<string>();
  const nowIso = new Date().toISOString();
  const sources: NormalizedSource[] = [];

  for (const row of rows) {
    const rawUrl = row.url?.trim();
    if (!rawUrl || !isValidHttpUrl(rawUrl) || seenUrls.has(rawUrl)) continue;
    seenUrls.add(rawUrl);

    let domain = row.domain?.trim() || "";
    if (!domain) {
      try {
        domain = new URL(rawUrl).hostname.replace(/^www\./, "");
      } catch {
        domain = "unknown";
      }
    } else {
      domain = domain.replace(/^www\./, "");
    }

    sources.push({
      id: crypto.randomUUID(),
      title: cleanSourceText(row.title?.trim() || "Untitled source", {
        isTitle: true,
      }),
      url: rawUrl,
      domain,
      publisher: domain,
      published_at: isValidPublishedDate(row.publishedDate),
      excerpt: cleanSourceText(row.excerpt?.trim() || ""),
      extracted_json: null,
      fetched_at: row.fetchedAt?.trim() || nowIso,
      verification_status: "excerpt_only",
    });
  }

  const resultsCount = payload.returned ?? rows.length;
  const estimatedCostUsd = Number(
    (resultsCount * SCENARIO_B_BUDGET.search.pricePerResultUsd).toFixed(4)
  );

  return {
    sources,
    resultsCount,
    estimatedCostUsd,
    requestId: payload.job_id ?? requestId,
  };
}

export async function extractMindcasePages(params: {
  apiKey: string;
  urls: string[];
}): Promise<{
  extractedByUrl: Map<string, string>;
  pagesCount: number;
  estimatedCostUsd: number;
  requestId: string;
}> {
  const validUrls = params.urls.filter(isValidHttpUrl).slice(0, 8);
  const extractedByUrl = new Map<string, string>();
  const requestId = crypto.randomUUID();

  if (validUrls.length === 0) {
    return { extractedByUrl, pagesCount: 0, estimatedCostUsd: 0, requestId };
  }

  const body = JSON.stringify({
    params: {
      urls: validUrls,
      fields: ["headline", "summary", "key_facts", "published_date"],
    },
  });

  try {
    const response = await fetchWithTimeout(
      `${MINDCASE_BASE_URL}/v1/data/web/extract/run?wait=true`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          "Content-Type": "application/json",
        },
        body,
      },
      15000
    );

    if (!response.ok) {
      return { extractedByUrl, pagesCount: 0, estimatedCostUsd: 0, requestId };
    }

    const payload = (await response.json()) as MindcaseExtractResponse;
    const rows = Array.isArray(payload.data) ? payload.data : [];

    rows.forEach((row, idx) => {
      const targetUrl = row.url?.trim() || validUrls[idx];
      if (targetUrl) {
        extractedByUrl.set(targetUrl, JSON.stringify(row));
      }
    });

    const pagesCount = payload.returned ?? extractedByUrl.size;
    return {
      extractedByUrl,
      pagesCount,
      estimatedCostUsd: Number(
        (pagesCount * SCENARIO_B_BUDGET.extract.pricePerPageUsd).toFixed(4)
      ),
      requestId: payload.job_id ?? requestId,
    };
  } catch {
    return { extractedByUrl, pagesCount: 0, estimatedCostUsd: 0, requestId };
  }
}

export async function searchMindcaseYouTube(params: {
  apiKey: string;
  query: string;
  topic: string;
  maxResults?: number;
}): Promise<{
  videos: YouTubeResource[];
  videosCount: number;
  estimatedCostUsd: number;
  requestId: string;
}> {
  const maxResults = Math.min(Math.max(params.maxResults ?? 5, 1), 10);
  const requestId = crypto.randomUUID();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const body = JSON.stringify({
    params: {
      query: params.query,
      maxResults,
      onlyVideosNewerThan: sevenDaysAgo,
    },
  });

  try {
    const response = await fetchWithTimeout(
      `${MINDCASE_BASE_URL}/v1/data/youtube/videos/run?wait=true`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.apiKey}`,
          "Content-Type": "application/json",
        },
        body,
      },
      12000
    );

    if (!response.ok) {
      return { videos: [], videosCount: 0, estimatedCostUsd: 0, requestId };
    }

    const payload = (await response.json()) as MindcaseYouTubeResponse;
    const rows = Array.isArray(payload.data) ? payload.data : [];
    const videos: YouTubeResource[] = [];

    for (const row of rows) {
      const videoUrl = (row.url || row.videoUrl || "").trim();
      const videoId = (row.videoId || row.id || "").trim();
      if (!videoUrl || !isValidHttpUrl(videoUrl) || !videoId) continue;

      videos.push({
        id: crypto.randomUUID(),
        video_id: videoId,
        title: cleanSourceText(row.title?.trim() || "Educational Video", {
          isTitle: true,
        }),
        url: videoUrl,
        channel_name: cleanSourceText(
          row.channelName?.trim() || "YouTube Channel",
          { isTitle: true }
        ),
        published_at: isValidPublishedDate(row.publishedAt),
        duration:
          row.duration !== undefined ? String(row.duration) : "unknown",
        topic: params.topic,
      });
    }

    const videosCount = payload.returned ?? rows.length;
    return {
      videos,
      videosCount,
      estimatedCostUsd: Number(
        (videosCount * SCENARIO_B_BUDGET.youtube.pricePerVideoUsd).toFixed(4)
      ),
      requestId: payload.job_id ?? requestId,
    };
  } catch {
    return { videos: [], videosCount: 0, estimatedCostUsd: 0, requestId };
  }
}

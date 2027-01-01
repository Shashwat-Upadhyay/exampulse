import type { BriefResponse, ExamId } from "../types/brief";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8787"
).replace(/\/+$/, "");

function getAnonymousSessionId(): string {
  const key = "exampulse_anon_session";
  let existing = localStorage.getItem(key);
  if (!existing) {
    existing = crypto.randomUUID();
    localStorage.setItem(key, existing);
  }
  return existing;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      error?: { message?: string };
    };
    if (body?.error?.message) return body.error.message;
  } catch {
    // Ignore JSON parse error
  }
  return `Request failed with status ${response.status}`;
}

export async function generateBrief(
  params: {
    exam: ExamId;
    subject: string;
    window?: "24h" | "7d";
  },
  signal?: AbortSignal
): Promise<BriefResponse> {
  const res = await fetch(`${API_BASE_URL}/api/briefs/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Session-Id": getAnonymousSessionId(),
    },
    body: JSON.stringify({
      exam: params.exam,
      subject: params.subject,
      window: params.window ?? "24h",
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  return (await res.json()) as BriefResponse;
}

export async function fetchSharedBrief(
  id: string,
  signal?: AbortSignal
): Promise<BriefResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/briefs/${encodeURIComponent(id)}`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as BriefResponse;
}

export async function submitFeedback(
  briefId: string,
  rating: 1 | -1
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/briefs/${encodeURIComponent(briefId)}/feedback`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rating }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}

export interface SavedBriefSummary {
  brief_id: string;
  exam: string;
  subject: string;
  title: string;
  saved_at: string;
}

export async function fetchSavedBriefs(): Promise<SavedBriefSummary[]> {
  const res = await fetch(`${API_BASE_URL}/api/saved`, {
    headers: { "X-Session-Id": getAnonymousSessionId() },
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as { items?: SavedBriefSummary[] };
  return data.items ?? [];
}

export async function saveBrief(briefId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/saved`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Session-Id": getAnonymousSessionId(),
    },
    body: JSON.stringify({ brief_id: briefId }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}

export async function removeSavedBrief(briefId: string): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/saved/${encodeURIComponent(briefId)}`,
    {
      method: "DELETE",
      headers: { "X-Session-Id": getAnonymousSessionId() },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}

export async function recordStudyProgress(
  briefId: string,
  quizScore: number,
  quizTotal: number
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/progress`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Session-Id": getAnonymousSessionId(),
    },
    body: JSON.stringify({
      brief_id: briefId,
      quiz_score: quizScore,
      quiz_total: quizTotal,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}

import { EXAM_LIST, getSubjectsForExam } from "./config/exams";
import {
  getBriefById,
  getIngestionJobByDate,
  getLatestBriefByCacheKey,
  getLatestBriefForExamSubject,
  getPersonalizedContentForExam,
  getRecentMindcaseUsageLogs,
  getYouTubeResourcesForExam,
  insertBriefWithDetails,
  insertFeedback,
  insertMindcaseUsage,
  insertStudyProgress,
  listSavedBriefsForSession,
  removeSavedBriefForSession,
  saveBriefForSession,
} from "./db/repositories";
import { buildCorsHeaders, errorResponse, jsonResponse } from "./lib/cors";
import { getClientIdentifier, hashIdentifier } from "./lib/hash";
import { createRedisHelper } from "./lib/redis";
import {
  buildDeterministicBrief,
  buildQuestionsFromItems,
} from "./services/briefBuilder";
import { getDailyBudgetStatus, remainingSearchAllowance } from "./services/budget";
import { runSharedIngestion } from "./services/ingestion";
import {
  buildExamSearchQuery,
  MindcaseError,
  searchMindcaseWeb,
} from "./services/mindcase";
import {
  FeedbackRequestSchema,
  GenerateBriefRequestSchema,
  SaveBriefRequestSchema,
  StudyProgressRequestSchema,
  type BriefResponse,
} from "./types/domain";
import type { Env } from "./types/env";

const BRIEF_CACHE_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const LOCK_TTL_SECONDS = 25;
const RATE_LIMIT_MAX = 12;
const RATE_LIMIT_WINDOW_SECONDS = 10 * 60;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(request, env),
      });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (request.method === "GET" && path === "/api/health") {
        return await handleHealth(request, env);
      }

      if (request.method === "GET" && path === "/api/exams") {
        return jsonResponse({ exams: EXAM_LIST }, 200, request, env);
      }

      if (request.method === "GET" && path === "/api/usage") {
        return await handleUsageDashboard(request, env);
      }

      if (request.method === "POST" && path === "/api/admin/ingest") {
        return await handleManualIngest(request, env);
      }

      if (request.method === "POST" && path === "/api/briefs/generate") {
        return await handleGenerateBrief(request, env);
      }

      const briefMatch = path.match(/^\/api\/briefs\/([a-zA-Z0-9-]+)$/);
      if (request.method === "GET" && briefMatch) {
        const brief = await getBriefById(env.DB, briefMatch[1]);
        if (!brief) {
          return errorResponse("Brief not found", "not_found", 404, request, env);
        }
        return jsonResponse(brief, 200, request, env);
      }

      const feedbackMatch = path.match(
        /^\/api\/briefs\/([a-zA-Z0-9-]+)\/feedback$/
      );
      if (request.method === "POST" && feedbackMatch) {
        return await handleFeedback(request, env, feedbackMatch[1]);
      }

      if (request.method === "GET" && path === "/api/saved") {
        const sessionId = request.headers.get("X-Session-Id")?.trim();
        if (!sessionId) {
          return jsonResponse({ items: [] }, 200, request, env);
        }
        const items = await listSavedBriefsForSession(env.DB, sessionId);
        return jsonResponse({ items }, 200, request, env);
      }

      if (request.method === "POST" && path === "/api/saved") {
        return await handleSaveBrief(request, env);
      }

      const savedMatch = path.match(/^\/api\/saved\/([a-zA-Z0-9-]+)$/);
      if (request.method === "DELETE" && savedMatch) {
        const sessionId = request.headers.get("X-Session-Id")?.trim();
        if (!sessionId) {
          return errorResponse("Missing X-Session-Id", "bad_request", 400, request, env);
        }
        await removeSavedBriefForSession(env.DB, sessionId, savedMatch[1]);
        return jsonResponse({ ok: true }, 200, request, env);
      }

      if (request.method === "POST" && path === "/api/progress") {
        return await handleStudyProgress(request, env);
      }

      return errorResponse("Route not found", "not_found", 404, request, env);
    } catch (err) {
      if (err instanceof MindcaseError) {
        return errorResponse(err.message, err.code, err.status, request, env);
      }
      return errorResponse(
        "Internal server error",
        "internal_error",
        500,
        request,
        env
      );
    }
  },

  async scheduled(
    _controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    const redis = createRedisHelper(env);
    ctx.waitUntil(runSharedIngestion(env, redis, { force: false }));
  },
};

async function handleHealth(request: Request, env: Env): Promise<Response> {
  let d1Ok = false;
  try {
    await env.DB.prepare("SELECT 1").first();
    d1Ok = true;
  } catch {
    d1Ok = false;
  }

  const redis = createRedisHelper(env);
  const redisOk = redis.isConfigured ? await redis.ping() : false;
  const mindcaseConfigured = Boolean(
    env.MINDCASE_API_KEY &&
      env.MINDCASE_API_KEY !== "mk_live_replace_me" &&
      env.MINDCASE_API_KEY.trim().length > 0
  );

  return jsonResponse(
    {
      status: d1Ok ? "ok" : "degraded",
      d1: d1Ok,
      redis: redisOk,
      mindcaseConfigured,
      timestamp: new Date().toISOString(),
    },
    200,
    request,
    env
  );
}

async function handleUsageDashboard(
  request: Request,
  env: Env
): Promise<Response> {
  const utcDate = new Date().toISOString().slice(0, 10);
  const budget = await getDailyBudgetStatus(env.DB, env, utcDate);
  const recentLogs = await getRecentMindcaseUsageLogs(env.DB, 15);
  const todayJob = await getIngestionJobByDate(env.DB, utcDate);

  return jsonResponse(
    {
      budget,
      todayJob,
      recentLogs,
    },
    200,
    request,
    env
  );
}

async function handleManualIngest(
  request: Request,
  env: Env
): Promise<Response> {
  const expectedToken = env.ADMIN_REFRESH_TOKEN?.trim();
  if (expectedToken) {
    const auth = request.headers.get("Authorization") ?? "";
    if (auth !== `Bearer ${expectedToken}`) {
      return errorResponse("Unauthorized", "unauthorized", 401, request, env);
    }
  }

  const redis = createRedisHelper(env);
  const result = await runSharedIngestion(env, redis, { force: true });
  return jsonResponse(result, 200, request, env);
}

async function handleGenerateBrief(
  request: Request,
  env: Env
): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", "bad_request", 400, request, env);
  }

  const parsed = GenerateBriefRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "Invalid exam, subject, or window selection",
      "validation_error",
      400,
      request,
      env
    );
  }

  const { exam, subject, window } = parsed.data;
  const validSubjects = getSubjectsForExam(exam);
  if (!validSubjects.includes(subject)) {
    return errorResponse(
      `Subject "${subject}" is not configured for ${exam}`,
      "validation_error",
      400,
      request,
      env
    );
  }

  const utcDate = new Date().toISOString().slice(0, 10);
  const subjectSlug = subject.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const cacheKey = `brief:${exam}:${subjectSlug}:${utcDate}`;
  const redis = createRedisHelper(env);

  // 1. Rate limit per hashed IP/session
  const clientHash = await hashIdentifier(getClientIdentifier(request));
  const rate = await redis.checkRateLimit(
    `rl:generate:${clientHash}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_SECONDS
  );
  if (!rate.allowed) {
    return errorResponse(
      "Rate limit reached. Please wait a few minutes before generating another brief.",
      "rate_limited",
      429,
      request,
      env
    );
  }

  // 2. Check Redis cache first
  const cachedRedis = await redis.getJson<BriefResponse>(cacheKey);
  if (cachedRedis) {
    return jsonResponse({ ...cachedRedis, cached: true }, 200, request, env);
  }

  // 3. Check D1 cache for today's brief
  const cachedDb = await getLatestBriefByCacheKey(env.DB, cacheKey);
  if (cachedDb) {
    await redis.setJson(cacheKey, cachedDb, BRIEF_CACHE_TTL_SECONDS);
    return jsonResponse({ ...cachedDb, cached: true }, 200, request, env);
  }

  // 4. Check shared ingested content in D1 (zero extra Mindcase cost!)
  const sharedItems = await getPersonalizedContentForExam(
    env.DB,
    exam,
    subject,
    5
  );
  if (sharedItems.length > 0) {
    const videos = await getYouTubeResourcesForExam(env.DB, exam, 4);
    const brief: BriefResponse = {
      id: crypto.randomUUID(),
      exam,
      subject,
      date_window: window,
      title: `${exam} Daily Brief: ${subject}`,
      generation_mode: "shared_ingestion",
      cached: false,
      retrieved_at: new Date().toISOString(),
      items: sharedItems,
      questions: buildQuestionsFromItems(exam, subject, sharedItems),
      videos,
    };

    await insertBriefWithDetails(env.DB, {
      brief,
      cacheKey,
      sources: [],
    });
    await redis.setJson(cacheKey, brief, BRIEF_CACHE_TTL_SECONDS);
    return jsonResponse(brief, 200, request, env);
  }

  // 5. No shared content yet: check budget before making a live Mindcase call
  const budget = await getDailyBudgetStatus(env.DB, env, utcDate);
  const searchAllowance = remainingSearchAllowance(budget);
  if (budget.budgetExhausted || searchAllowance <= 0) {
    const fallback = await getLatestBriefForExamSubject(env.DB, exam, subject);
    if (fallback) {
      return jsonResponse(
        {
          ...fallback,
          cached: true,
          budget_exhausted: true,
          last_updated_at: fallback.retrieved_at,
        },
        200,
        request,
        env
      );
    }
    return errorResponse(
      "Daily Mindcase budget limit reached and no cached brief is available yet.",
      "budget_cap_reached",
      429,
      request,
      env
    );
  }

  const apiKey = env.MINDCASE_API_KEY?.trim();
  if (!apiKey || apiKey === "mk_live_replace_me") {
    return errorResponse(
      "Mindcase API key is not configured on the Worker.",
      "provider_not_configured",
      503,
      request,
      env
    );
  }

  const lockKey = `lock:${cacheKey}`;
  const acquired = await redis.acquireLock(lockKey, LOCK_TTL_SECONDS);
  if (!acquired) {
    return errorResponse(
      "A brief for this topic is currently being generated. Please retry in a few seconds.",
      "generation_in_progress",
      409,
      request,
      env
    );
  }

  try {
    const query = buildExamSearchQuery(exam, subject);
    const maxResults = Math.min(5, searchAllowance);
    const searchRes = await searchMindcaseWeb({
      apiKey,
      query,
      maxResults,
      window,
    });

    await insertMindcaseUsage(env.DB, {
      id: crypto.randomUUID(),
      requestId: searchRes.requestId,
      endpoint: "/v1/data/web/search/run",
      searchQuery: query,
      resultsReturned: searchRes.resultsCount,
      pagesExtracted: 0,
      videosReturned: 0,
      estimatedChargeUsd: searchRes.estimatedCostUsd,
      success: true,
      errorMessage: null,
      createdAt: new Date().toISOString(),
    });

    if (searchRes.sources.length === 0) {
      return errorResponse(
        "No live sources matched this topic right now. Try another subject or wider window.",
        "empty_search_results",
        404,
        request,
        env
      );
    }

    const videos = await getYouTubeResourcesForExam(env.DB, exam, 4);
    const brief = buildDeterministicBrief({
      exam,
      subject,
      window,
      sources: searchRes.sources,
      videos,
    });

    await insertBriefWithDetails(env.DB, {
      brief,
      cacheKey,
      sources: searchRes.sources,
    });
    await redis.setJson(cacheKey, brief, BRIEF_CACHE_TTL_SECONDS);

    return jsonResponse(brief, 200, request, env);
  } finally {
    await redis.releaseLock(lockKey);
  }
}

async function handleFeedback(
  request: Request,
  env: Env,
  briefId: string
): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", "bad_request", 400, request, env);
  }

  const parsed = FeedbackRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "Invalid feedback payload",
      "validation_error",
      400,
      request,
      env
    );
  }

  const existing = await getBriefById(env.DB, briefId);
  if (!existing) {
    return errorResponse("Brief not found", "not_found", 404, request, env);
  }

  await insertFeedback(env.DB, {
    id: crypto.randomUUID(),
    brief_id: briefId,
    rating: parsed.data.rating,
    feedback_text: parsed.data.feedback_text ?? null,
    created_at: new Date().toISOString(),
  });

  return jsonResponse({ ok: true }, 201, request, env);
}

async function handleSaveBrief(request: Request, env: Env): Promise<Response> {
  const sessionId = request.headers.get("X-Session-Id")?.trim();
  if (!sessionId) {
    return errorResponse("Missing X-Session-Id", "bad_request", 400, request, env);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", "bad_request", 400, request, env);
  }

  const parsed = SaveBriefRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse("Invalid brief_id", "validation_error", 400, request, env);
  }

  await saveBriefForSession(env.DB, {
    id: crypto.randomUUID(),
    sessionId,
    briefId: parsed.data.brief_id,
    savedAt: new Date().toISOString(),
  });

  return jsonResponse({ ok: true }, 201, request, env);
}

async function handleStudyProgress(
  request: Request,
  env: Env
): Promise<Response> {
  const sessionId = request.headers.get("X-Session-Id")?.trim();
  if (!sessionId) {
    return errorResponse("Missing X-Session-Id", "bad_request", 400, request, env);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", "bad_request", 400, request, env);
  }

  const parsed = StudyProgressRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "Invalid study progress payload",
      "validation_error",
      400,
      request,
      env
    );
  }

  await insertStudyProgress(env.DB, {
    id: crypto.randomUUID(),
    sessionId,
    briefId: parsed.data.brief_id,
    quizScore: parsed.data.quiz_score,
    quizTotal: parsed.data.quiz_total,
    completedAt: new Date().toISOString(),
  });

  return jsonResponse({ ok: true }, 201, request, env);
}

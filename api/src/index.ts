import { ACTIVE_EXAM_LIST, getSubjectsForExam, isExamEnabled } from "./config/exams";
import {
  getBriefById,
  getIngestionJobByDate,
  getLatestBriefByCacheKey,
  getLatestBriefForExamSubject,
  getPersonalizedContentForExam,
  getRecentGeminiUsageLogs,
  getRecentMindcaseUsageLogs,
  getYouTubeResourcesForExam,
  insertBriefWithDetails,
  insertFeedback,
  insertGeminiUsage,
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
  sanitizeBriefResponse,
} from "./services/briefBuilder";
import {
  getDailyBudgetStatus,
  getDailyGeminiBudgetStatus,
  remainingGeminiAllowance,
  remainingSearchAllowance,
} from "./services/budget";
import { enrichSourceWithGemini, isGeminiConfigured } from "./services/gemini";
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
        return jsonResponse({ status: "ok" }, 200, request, env);
      }

      if (request.method === "GET" && path === "/api/exams") {
        return jsonResponse({ exams: ACTIVE_EXAM_LIST }, 200, request, env);
      }

      if (request.method === "GET" && path === "/api/admin/health") {
        const authErr = requireAdminAuth(request, env);
        if (authErr) return authErr;
        return await handleAdminHealth(request, env);
      }

      if (request.method === "GET" && path === "/api/usage") {
        const authErr = requireAdminAuth(request, env);
        if (authErr) return authErr;
        return await handleUsageDashboard(request, env);
      }

      if (request.method === "POST" && path === "/api/admin/ingest") {
        const authErr = requireAdminAuth(request, env);
        if (authErr) return authErr;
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
        return jsonResponse(sanitizeBriefResponse(brief), 200, request, env);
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
        return errorResponse(
          "Unable to retrieve live sources right now. Please try again shortly.",
          "upstream_unavailable",
          err.status,
          request,
          env
        );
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

function requireAdminAuth(request: Request, env: Env): Response | null {
  const expectedToken = env.ADMIN_REFRESH_TOKEN?.trim();
  if (!expectedToken || expectedToken === "replace_me_admin_token") {
    return errorResponse(
      "Operator endpoint is not configured.",
      "admin_not_configured",
      503,
      request,
      env
    );
  }
  const auth = request.headers.get("Authorization") ?? "";
  if (auth !== `Bearer ${expectedToken}`) {
    return errorResponse("Unauthorized", "unauthorized", 401, request, env);
  }
  return null;
}

async function handleAdminHealth(request: Request, env: Env): Promise<Response> {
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
      geminiConfigured: isGeminiConfigured(env.GEMINI_API_KEY),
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
  const geminiBudget = await getDailyGeminiBudgetStatus(env.DB, env, utcDate);
  const recentGeminiLogs = await getRecentGeminiUsageLogs(env.DB, 15);
  const todayJob = await getIngestionJobByDate(env.DB, utcDate);

  return jsonResponse(
    {
      budget,
      geminiBudget,
      todayJob,
      recentLogs,
      recentGeminiLogs,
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
  if (!isExamEnabled(exam)) {
    return errorResponse(
      `Examination "${exam}" is not enabled yet.`,
      "exam_not_enabled",
      400,
      request,
      env
    );
  }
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
  const cacheKey = `v2:brief:${exam}:${subjectSlug}:${window}:${utcDate}`;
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
    return jsonResponse(
      { ...sanitizeBriefResponse(cachedRedis), cached: true },
      200,
      request,
      env
    );
  }

  // 3. Check D1 cache for today's brief
  const cachedDb = await getLatestBriefByCacheKey(env.DB, cacheKey);
  if (cachedDb) {
    const cleanCachedDb = sanitizeBriefResponse(cachedDb);
    await redis.setJson(cacheKey, cleanCachedDb, BRIEF_CACHE_TTL_SECONDS);
    return jsonResponse({ ...cleanCachedDb, cached: true }, 200, request, env);
  }

  // 4. Check shared ingested content in D1 (zero extra Mindcase cost!)
  const windowMs =
    window === "7d" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const sinceIso = new Date(Date.now() - windowMs).toISOString();
  const sharedItems = await getPersonalizedContentForExam(
    env.DB,
    exam,
    subject,
    5,
    sinceIso
  );
  if (sharedItems.length > 0) {
    const videos = await getYouTubeResourcesForExam(env.DB, exam, 4);
    const brief = sanitizeBriefResponse({
      id: crypto.randomUUID(),
      exam,
      subject,
      date_window: window,
      title: `${exam} Daily Brief: ${subject}`,
      generation_mode: "shared_ingestion",
      cached: false,
      retrieved_at: new Date().toISOString(),
      items: sharedItems,
      questions: [],
      videos,
    });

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
      const cleanFallback = sanitizeBriefResponse(fallback);
      return jsonResponse(
        {
          ...cleanFallback,
          cached: true,
          budget_exhausted: true,
          last_updated_at: cleanFallback.retrieved_at,
        },
        200,
        request,
        env
      );
    }
    return errorResponse(
      "Daily generation limit reached and no cached brief is available yet.",
      "daily_limit_reached",
      429,
      request,
      env
    );
  }

  const apiKey = env.MINDCASE_API_KEY?.trim();
  if (!apiKey || apiKey === "mk_live_replace_me") {
    return errorResponse(
      "Live brief generation is temporarily unavailable.",
      "service_unavailable",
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
    let brief = buildDeterministicBrief({
      exam,
      subject,
      window,
      sources: searchRes.sources,
      videos,
    });

    if (isGeminiConfigured(env.GEMINI_API_KEY) && env.GEMINI_API_KEY) {
      const geminiBudget = await getDailyGeminiBudgetStatus(
        env.DB,
        env,
        utcDate
      );
      const allowance = Math.min(2, remainingGeminiAllowance(geminiBudget));
      if (allowance > 0) {
        let enrichedAny = false;
        const updatedItems = [...brief.items];
        for (let i = 0; i < Math.min(allowance, updatedItems.length); i++) {
          const item = updatedItems[i];
          try {
            const enriched = await enrichSourceWithGemini({
              apiKey: env.GEMINI_API_KEY,
              model: env.GEMINI_MODEL,
              headline: item.headline,
              sourceText: item.what_happened,
              publisher: item.publisher,
              publishedAt: item.published_at,
              targets: [{ exam, subject }],
            });
            const note = enriched.notesByExam[exam];
            updatedItems[i] = {
              ...item,
              what_happened: enriched.summary || item.what_happened,
              prelims_facts:
                enriched.keyFacts.length > 0
                  ? enriched.keyFacts
                  : item.prelims_facts,
              why_it_matters: note?.whyItMatters || item.why_it_matters,
              mains_angle: note?.analyticalAngle || item.mains_angle,
            };
            enrichedAny = true;

            await insertGeminiUsage(env.DB, {
              id: crypto.randomUUID(),
              model: enriched.model,
              purpose: "live_brief_enrichment",
              inputTokens: enriched.inputTokens,
              outputTokens: enriched.outputTokens,
              estimatedChargeUsd: enriched.estimatedCostUsd,
              success: true,
              errorMessage: null,
              createdAt: new Date().toISOString(),
            });
          } catch (err) {
            await insertGeminiUsage(env.DB, {
              id: crypto.randomUUID(),
              model: env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
              purpose: "live_brief_enrichment",
              inputTokens: 0,
              outputTokens: 0,
              estimatedChargeUsd: 0,
              success: false,
              errorMessage:
                err instanceof Error ? err.message : "Gemini error",
              createdAt: new Date().toISOString(),
            }).catch(() => {});
          }
        }
        if (enrichedAny) {
          brief = {
            ...brief,
            items: updatedItems,
            questions: buildQuestionsFromItems(exam, subject, updatedItems),
          };
        }
      }
    }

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

  const existing = await getBriefById(env.DB, parsed.data.brief_id);
  if (!existing) {
    return errorResponse("Brief not found", "not_found", 404, request, env);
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

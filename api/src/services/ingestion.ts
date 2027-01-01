import { SCENARIO_B_BUDGET } from "../config/budget";
import { EXAM_CONFIGS } from "../config/exams";
import {
  getIngestionJobByDate,
  insertGeminiUsage,
  insertMindcaseUsage,
  insertYouTubeResources,
  upsertIngestionJob,
  upsertSharedSourceAndContent,
} from "../db/repositories";
import { cleanSourceText } from "../lib/html";
import type { RedisHelper } from "../lib/redis";
import type { ExamId, NormalizedSource } from "../types/domain";
import type { Env } from "../types/env";
import {
  buildExamRelevanceText,
  buildMainsAngle,
  extractCompleteKeyFacts,
  getSyllabusTagsForExamSubject,
} from "./briefBuilder";
import {
  getDailyBudgetStatus,
  getDailyGeminiBudgetStatus,
  remainingExtractAllowance,
  remainingGeminiAllowance,
  remainingSearchAllowance,
  remainingYouTubeAllowance,
} from "./budget";
import { enrichSourceWithGemini, isGeminiConfigured } from "./gemini";
import {
  extractMindcasePages,
  searchMindcaseWeb,
  searchMindcaseYouTube,
} from "./mindcase";

export interface DiscoveryCluster {
  id: string;
  name: string;
  query: string;
  targetExams: ExamId[];
  defaultSubjectByExam: Partial<Record<ExamId, string>>;
}

export const DISCOVERY_CLUSTERS: DiscoveryCluster[] = [
  {
    id: "general_ca",
    name: "General Current Affairs",
    query: "India government policy PIB Supreme Court current affairs",
    targetExams: ["UPSC", "MPSC", "CDS", "SSC"],
    defaultSubjectByExam: {
      UPSC: "Polity and Governance",
      MPSC: "General Studies",
      CDS: "General Awareness",
      SSC: "General Awareness",
    },
  },
  {
    id: "economy_finance",
    name: "Economy and Finance",
    query: "India RBI monetary policy economy GST banking SEBI",
    targetExams: ["UPSC", "CA", "Banking", "RBI"],
    defaultSubjectByExam: {
      UPSC: "Economy",
      CA: "GST",
      Banking: "Monetary Policy",
      RBI: "Monetary Policy",
    },
  },
  {
    id: "agri_rural",
    name: "Agriculture and Rural Development",
    query: "India agriculture NABARD rural development MSP food security",
    targetExams: ["NABARD", "UPSC", "MPSC"],
    defaultSubjectByExam: {
      NABARD: "Agriculture",
      UPSC: "Government Schemes",
      MPSC: "Maharashtra Economy",
    },
  },
  {
    id: "maharashtra",
    name: "Maharashtra Affairs",
    query: "Maharashtra government cabinet scheme economy MPSC",
    targetExams: ["MPSC", "UPSC"],
    defaultSubjectByExam: {
      MPSC: "Maharashtra Government Schemes",
      UPSC: "Polity and Governance",
    },
  },
  {
    id: "defence_ir",
    name: "Defence and International Relations",
    query: "India defence DRDO military exercise foreign policy MEA",
    targetExams: ["CDS", "UPSC"],
    defaultSubjectByExam: {
      CDS: "Defence",
      UPSC: "International Relations",
    },
  },
  {
    id: "regulatory_exams",
    name: "Regulatory and Examination Updates",
    query: "ICAI RBI SEBI NABARD SSC official notification circular",
    targetExams: ["CA", "RBI", "NABARD", "SSC", "Banking"],
    defaultSubjectByExam: {
      CA: "ICAI announcements",
      RBI: "RBI Notifications",
      NABARD: "Rural Schemes",
      SSC: "Recruitment Notifications",
      Banking: "RBI developments",
    },
  },
];

const PRIORITY_DOMAINS = [
  "pib.gov.in",
  "rbi.org.in",
  "sebi.gov.in",
  "icai.org",
  "nabard.org",
  "maharashtra.gov.in",
  "mpsc.gov.in",
  "upsc.gov.in",
  "ssc.gov.in",
  "mod.gov.in",
  "prsindia.org",
  "mca.gov.in",
  "cbic.gov.in",
];

function scoreDomainPriority(domain: string): number {
  const clean = domain.toLowerCase();
  if (PRIORITY_DOMAINS.some((d) => clean === d || clean.endsWith(`.${d}`))) {
    return 1.0;
  }
  if (clean.endsWith(".gov.in") || clean.endsWith(".nic.in")) {
    return 0.9;
  }
  return 0.65;
}

export async function runSharedIngestion(
  env: Env,
  redis: RedisHelper,
  options?: { force?: boolean }
): Promise<{
  status: "completed" | "partial" | "skipped" | "budget_exhausted";
  clustersCompleted: number;
  resultsFetched: number;
  pagesExtracted: number;
  videosFetched: number;
  totalEstimatedUsd: number;
  errors: string[];
}> {
  const utcDate = new Date().toISOString().slice(0, 10);
  const startedAt = new Date().toISOString();
  const jobId = `job-${utcDate}`;

  if (!options?.force) {
    const existingJob = await getIngestionJobByDate(env.DB, utcDate);
    if (existingJob && existingJob.status === "completed") {
      return {
        status: "skipped",
        clustersCompleted: DISCOVERY_CLUSTERS.length,
        resultsFetched: 0,
        pagesExtracted: 0,
        videosFetched: 0,
        totalEstimatedUsd: 0,
        errors: [],
      };
    }
  }

  const apiKey = env.MINDCASE_API_KEY?.trim();
  if (!apiKey || apiKey === "mk_live_replace_me") {
    return {
      status: "partial",
      clustersCompleted: 0,
      resultsFetched: 0,
      pagesExtracted: 0,
      videosFetched: 0,
      totalEstimatedUsd: 0,
      errors: ["MINDCASE_API_KEY is not configured"],
    };
  }

  const lockKey = `lock:ingestion:${utcDate}`;
  const acquired = await redis.acquireLock(lockKey, 120);
  if (!acquired) {
    return {
      status: "skipped",
      clustersCompleted: 0,
      resultsFetched: 0,
      pagesExtracted: 0,
      videosFetched: 0,
      totalEstimatedUsd: 0,
      errors: ["Ingestion lock already held"],
    };
  }

  const errors: string[] = [];
  let clustersCompleted = 0;
  let resultsFetched = 0;
  let pagesExtracted = 0;
  let videosFetched = 0;
  let totalEstimatedUsd = 0;

  try {
    await upsertIngestionJob(env.DB, {
      id: jobId,
      jobDate: utcDate,
      status: "running",
      clustersCompleted: 0,
      resultsFetched: 0,
      pagesExtracted: 0,
      videosFetched: 0,
      totalEstimatedUsd: 0,
      errorSummary: null,
      startedAt,
      completedAt: null,
    });

    const collectedByUrl = new Map<
      string,
      { source: NormalizedSource; cluster: DiscoveryCluster; score: number }
    >();

    // 1. Run up to 6 shared discovery search clusters
    for (const cluster of DISCOVERY_CLUSTERS) {
      const budget = await getDailyBudgetStatus(env.DB, env, utcDate);
      const searchRemaining = remainingSearchAllowance(budget);
      if (searchRemaining <= 0) {
        errors.push("Daily search allocation reached");
        break;
      }

      const maxResults = Math.min(
        SCENARIO_B_BUDGET.search.maxResultsPerClusterJob,
        searchRemaining
      );

      try {
        const searchRes = await searchMindcaseWeb({
          apiKey,
          query: cluster.query,
          maxResults,
          window: "24h",
        });

        resultsFetched += searchRes.resultsCount;
        totalEstimatedUsd += searchRes.estimatedCostUsd;
        clustersCompleted += 1;

        await insertMindcaseUsage(env.DB, {
          id: crypto.randomUUID(),
          requestId: searchRes.requestId,
          endpoint: "/v1/data/web/search/run",
          searchQuery: cluster.query,
          resultsReturned: searchRes.resultsCount,
          pagesExtracted: 0,
          videosReturned: 0,
          estimatedChargeUsd: searchRes.estimatedCostUsd,
          success: true,
          errorMessage: null,
          createdAt: new Date().toISOString(),
        });

        for (const src of searchRes.sources) {
          const score = scoreDomainPriority(src.domain);
          if (!collectedByUrl.has(src.url)) {
            collectedByUrl.set(src.url, { source: src, cluster, score });
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Cluster search failed";
        errors.push(`${cluster.id}: ${msg}`);
        await insertMindcaseUsage(env.DB, {
          id: crypto.randomUUID(),
          requestId: crypto.randomUUID(),
          endpoint: "/v1/data/web/search/run",
          searchQuery: cluster.query,
          resultsReturned: 0,
          pagesExtracted: 0,
          videosReturned: 0,
          estimatedChargeUsd: 0,
          success: false,
          errorMessage: msg,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // 2. Select up to 8 highest-value pages for extraction
    const budgetBeforeExtract = await getDailyBudgetStatus(env.DB, env, utcDate);
    const extractAllowance = remainingExtractAllowance(budgetBeforeExtract);
    const rankedCandidates = Array.from(collectedByUrl.values()).sort(
      (a, b) => b.score - a.score
    );

    if (extractAllowance > 0 && rankedCandidates.length > 0) {
      const urlsToExtract = rankedCandidates
        .slice(0, extractAllowance)
        .map((c) => c.source.url);

      const extractRes = await extractMindcasePages({
        apiKey,
        urls: urlsToExtract,
      });

      if (extractRes.pagesCount > 0) {
        pagesExtracted += extractRes.pagesCount;
        totalEstimatedUsd += extractRes.estimatedCostUsd;

        await insertMindcaseUsage(env.DB, {
          id: crypto.randomUUID(),
          requestId: extractRes.requestId,
          endpoint: "/v1/data/web/extract/run",
          searchQuery: null,
          resultsReturned: 0,
          pagesExtracted: extractRes.pagesCount,
          videosReturned: 0,
          estimatedChargeUsd: extractRes.estimatedCostUsd,
          success: true,
          errorMessage: null,
          createdAt: new Date().toISOString(),
        });

        for (const [url, jsonStr] of extractRes.extractedByUrl.entries()) {
          const entry = collectedByUrl.get(url);
          if (entry) {
            entry.source.extracted_json = jsonStr;
            entry.source.verification_status = "extracted_verified";
          }
        }
      }
    }

    // 3. Persist deduplicated shared sources & many-to-many exam mappings
    const geminiEnabled = isGeminiConfigured(env.GEMINI_API_KEY);
    let geminiBudget = geminiEnabled
      ? await getDailyGeminiBudgetStatus(env.DB, env, utcDate)
      : null;

    for (const { source, cluster, score } of rankedCandidates) {
      let extractedSummary: string | null = null;
      let extractedFacts: string[] = [];
      let headline = cleanSourceText(source.title, { isTitle: true });

      if (source.extracted_json) {
        try {
          const parsed = JSON.parse(source.extracted_json) as {
            headline?: string;
            summary?: string;
            key_facts?: string[] | string;
          };
          if (parsed.headline) {
            headline = cleanSourceText(parsed.headline, { isTitle: true });
          }
          if (parsed.summary) {
            extractedSummary = cleanSourceText(parsed.summary);
          }
          if (Array.isArray(parsed.key_facts)) {
            extractedFacts = parsed.key_facts
              .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
              .map((f) => cleanSourceText(f));
          }
        } catch {
          // Ignore malformed extracted JSON
        }
      }

      let whatHappened =
        extractedSummary ||
        cleanSourceText(source.excerpt) ||
        "Excerpt unavailable; open the primary source link for full details.";
      let prelimsFacts = extractCompleteKeyFacts(whatHappened, extractedFacts);

      const enabledExamTargets = cluster.targetExams
        .filter((examId) => EXAM_CONFIGS[examId].enabled)
        .map((examId) => ({
          exam: examId,
          subject:
            cluster.defaultSubjectByExam[examId] ??
            EXAM_CONFIGS[examId].subjects[0],
        }));

      if (enabledExamTargets.length === 0) continue;

      let geminiNotes: Partial<
        Record<ExamId, { whyItMatters: string; analyticalAngle: string }>
      > = {};

      if (
        geminiEnabled &&
        geminiBudget &&
        remainingGeminiAllowance(geminiBudget) > 0 &&
        env.GEMINI_API_KEY
      ) {
        try {
          const enriched = await enrichSourceWithGemini({
            apiKey: env.GEMINI_API_KEY,
            model: env.GEMINI_MODEL,
            headline,
            sourceText: whatHappened,
            publisher: source.publisher,
            publishedAt: source.published_at,
            targets: enabledExamTargets,
          });
          if (enriched.summary) whatHappened = enriched.summary;
          if (enriched.keyFacts.length > 0) prelimsFacts = enriched.keyFacts;
          geminiNotes = enriched.notesByExam;

          await insertGeminiUsage(env.DB, {
            id: crypto.randomUUID(),
            model: enriched.model,
            purpose: "shared_ingestion_enrichment",
            inputTokens: enriched.inputTokens,
            outputTokens: enriched.outputTokens,
            estimatedChargeUsd: enriched.estimatedCostUsd,
            success: true,
            errorMessage: null,
            createdAt: new Date().toISOString(),
          });

          geminiBudget = {
            ...geminiBudget,
            requestsUsed: geminiBudget.requestsUsed + 1,
            estimatedSpendUsd: Number(
              (geminiBudget.estimatedSpendUsd + enriched.estimatedCostUsd).toFixed(6)
            ),
          };
          geminiBudget.budgetExhausted =
            geminiBudget.emergencyStop ||
            geminiBudget.requestsUsed >= geminiBudget.requestsCap ||
            geminiBudget.estimatedSpendUsd >= geminiBudget.dailyCapUsd;
        } catch (err) {
          await insertGeminiUsage(env.DB, {
            id: crypto.randomUUID(),
            model: env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
            purpose: "shared_ingestion_enrichment",
            inputTokens: 0,
            outputTokens: 0,
            estimatedChargeUsd: 0,
            success: false,
            errorMessage: err instanceof Error ? err.message : "Gemini error",
            createdAt: new Date().toISOString(),
          }).catch(() => {});
          geminiBudget = {
            ...geminiBudget,
            requestsUsed: geminiBudget.requestsUsed + 1,
          };
          geminiBudget.budgetExhausted =
            geminiBudget.emergencyStop ||
            geminiBudget.requestsUsed >= geminiBudget.requestsCap ||
            geminiBudget.estimatedSpendUsd >= geminiBudget.dailyCapUsd;
        }
      }

      const mappings = enabledExamTargets.map(({ exam, subject }) => ({
        examId: exam,
        subject,
        relevanceScore: score,
        whyItMatters:
          geminiNotes[exam]?.whyItMatters ||
          buildExamRelevanceText(exam, subject),
        mainsAngle:
          geminiNotes[exam]?.analyticalAngle ||
          buildMainsAngle(exam, subject),
        syllabusTags: getSyllabusTagsForExamSubject(exam, subject),
      }));

      await upsertSharedSourceAndContent(env.DB, {
        source,
        clusterId: cluster.id,
        headline,
        whatHappened,
        extractedText: extractedSummary,
        prelimsFacts,
        mappings,
      });
    }

    // 4. Fetch up to 10 educational YouTube videos/day
    const budgetBeforeYt = await getDailyBudgetStatus(env.DB, env, utcDate);
    const ytAllowance = remainingYouTubeAllowance(budgetBeforeYt);
    if (ytAllowance > 0) {
      const ytQueries: Array<{
        query: string;
        topic: string;
        examTags: ExamId[];
      }> = [
        {
          query: "UPSC MPSC daily current affairs PIB analysis",
          topic: "Current Affairs & Governance",
          examTags: ["UPSC", "MPSC", "CDS", "SSC"],
        },
        {
          query: "RBI Monetary Policy Economy Banking NABARD CA",
          topic: "Economy & Banking",
          examTags: ["UPSC", "CA", "Banking", "RBI", "NABARD"],
        },
      ];

      for (const yq of ytQueries) {
        const currentYtBudget = await getDailyBudgetStatus(env.DB, env, utcDate);
        const rem = remainingYouTubeAllowance(currentYtBudget);
        if (rem <= 0) break;

        const ytRes = await searchMindcaseYouTube({
          apiKey,
          query: yq.query,
          topic: yq.topic,
          maxResults: Math.min(5, rem),
        });

        if (ytRes.videosCount > 0) {
          videosFetched += ytRes.videosCount;
          totalEstimatedUsd += ytRes.estimatedCostUsd;

          await insertYouTubeResources(
            env.DB,
            ytRes.videos.map((v) => ({ ...v, examTags: yq.examTags })),
            new Date().toISOString()
          );

          await insertMindcaseUsage(env.DB, {
            id: crypto.randomUUID(),
            requestId: ytRes.requestId,
            endpoint: "/v1/data/youtube/videos/run",
            searchQuery: yq.query,
            resultsReturned: 0,
            pagesExtracted: 0,
            videosReturned: ytRes.videosCount,
            estimatedChargeUsd: ytRes.estimatedCostUsd,
            success: true,
            errorMessage: null,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    const finalBudget = await getDailyBudgetStatus(env.DB, env, utcDate);
    await redis.setJson(`usage:mindcase:${utcDate}`, finalBudget, 24 * 60 * 60);

    const finalStatus =
      errors.length === 0 ? "completed" : clustersCompleted > 0 ? "partial" : "failed";

    await upsertIngestionJob(env.DB, {
      id: jobId,
      jobDate: utcDate,
      status: finalStatus,
      clustersCompleted,
      resultsFetched,
      pagesExtracted,
      videosFetched,
      totalEstimatedUsd: Number(totalEstimatedUsd.toFixed(4)),
      errorSummary: errors.length > 0 ? errors.join("; ") : null,
      startedAt,
      completedAt: new Date().toISOString(),
    });

    return {
      status: finalStatus === "failed" ? "budget_exhausted" : finalStatus,
      clustersCompleted,
      resultsFetched,
      pagesExtracted,
      videosFetched,
      totalEstimatedUsd: Number(totalEstimatedUsd.toFixed(4)),
      errors,
    };
  } finally {
    await redis.releaseLock(lockKey);
  }
}

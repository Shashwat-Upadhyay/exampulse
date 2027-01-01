import type {
  BriefItem,
  BriefResponse,
  ExamId,
  McqQuestion,
  NormalizedSource,
  YouTubeResource,
} from "../types/domain";

export interface BriefRow {
  id: string;
  exam: ExamId;
  subject: string;
  date_window: string;
  title: string;
  summary_json: string;
  created_at: string;
  cache_key: string;
  is_public: number;
}

export async function insertBriefWithDetails(
  db: D1Database,
  params: {
    brief: BriefResponse;
    cacheKey: string;
    sources: NormalizedSource[];
  }
): Promise<void> {
  const { brief, cacheKey, sources } = params;
  const statements: D1PreparedStatement[] = [];

  statements.push(
    db
      .prepare(
        `INSERT INTO briefs (id, exam, subject, date_window, title, summary_json, created_at, cache_key, is_public)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1)`
      )
      .bind(
        brief.id,
        brief.exam,
        brief.subject,
        brief.date_window,
        brief.title,
        JSON.stringify(brief.items),
        brief.retrieved_at,
        cacheKey
      )
  );

  for (const src of sources) {
    statements.push(
      db
        .prepare(
          `INSERT INTO sources (id, brief_id, title, url, domain, published_at, excerpt, extracted_json, fetched_at, publisher, freshness, verification_status)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
           ON CONFLICT(url) DO UPDATE SET
             extracted_json = COALESCE(excluded.extracted_json, sources.extracted_json),
             verification_status = CASE
               WHEN excluded.verification_status = 'extracted_verified' THEN 'extracted_verified'
               ELSE sources.verification_status
             END,
             fetched_at = excluded.fetched_at`
        )
        .bind(
          src.id,
          brief.id,
          src.title,
          src.url,
          src.domain,
          src.published_at,
          src.excerpt,
          src.extracted_json,
          src.fetched_at,
          src.publisher,
          src.published_at !== "date not provided" ? "dated" : "undated",
          src.verification_status
        )
    );
  }

  for (const q of brief.questions) {
    statements.push(
      db
        .prepare(
          `INSERT INTO questions (id, brief_id, question_type, question_text, options_json, answer, explanation)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
        .bind(
          q.id,
          brief.id,
          q.question_type,
          q.question_text,
          JSON.stringify(q.options),
          q.answer_index,
          q.explanation
        )
    );
  }

  await db.batch(statements);
}

export async function getBriefById(
  db: D1Database,
  id: string
): Promise<BriefResponse | null> {
  const row = await db
    .prepare(
      `SELECT id, exam, subject, date_window, title, summary_json, created_at, cache_key, is_public
       FROM briefs WHERE id = ?1 AND is_public = 1 LIMIT 1`
    )
    .bind(id)
    .first<BriefRow>();

  if (!row) return null;

  const qRows = await db
    .prepare(
      `SELECT id, question_type, question_text, options_json, answer, explanation
       FROM questions WHERE brief_id = ?1`
    )
    .bind(row.id)
    .all<{
      id: string;
      question_type: "prelims_mcq";
      question_text: string;
      options_json: string;
      answer: number;
      explanation: string;
    }>();

  const items = JSON.parse(row.summary_json) as BriefItem[];
  const questions: McqQuestion[] = (qRows.results ?? []).map((q) => ({
    id: q.id,
    question_type: q.question_type,
    question_text: q.question_text,
    options: JSON.parse(q.options_json) as string[],
    answer_index: q.answer,
    explanation: q.explanation,
  }));

  const videos = await getYouTubeResourcesForExam(db, row.exam, 4);

  return {
    id: row.id,
    exam: row.exam,
    subject: row.subject,
    date_window: row.date_window,
    title: row.title,
    generation_mode: "shared_ingestion",
    cached: true,
    last_updated_at: row.created_at,
    retrieved_at: row.created_at,
    items,
    questions,
    videos,
  };
}

export async function getLatestBriefByCacheKey(
  db: D1Database,
  cacheKey: string
): Promise<BriefResponse | null> {
  const row = await db
    .prepare(
      `SELECT id FROM briefs WHERE cache_key = ?1 ORDER BY created_at DESC LIMIT 1`
    )
    .bind(cacheKey)
    .first<{ id: string }>();

  if (!row) return null;
  return getBriefById(db, row.id);
}

export async function getLatestBriefForExamSubject(
  db: D1Database,
  exam: ExamId,
  subject: string
): Promise<BriefResponse | null> {
  const row = await db
    .prepare(
      `SELECT id FROM briefs WHERE exam = ?1 AND subject = ?2 ORDER BY created_at DESC LIMIT 1`
    )
    .bind(exam, subject)
    .first<{ id: string }>();

  if (!row) return null;
  return getBriefById(db, row.id);
}

export async function upsertSharedSourceAndContent(
  db: D1Database,
  params: {
    source: NormalizedSource;
    clusterId: string;
    headline: string;
    whatHappened: string;
    extractedText: string | null;
    prelimsFacts: string[];
    mappings: Array<{
      examId: ExamId;
      subject: string;
      relevanceScore: number;
      whyItMatters: string;
      mainsAngle: string;
      syllabusTags: string[];
    }>;
  }
): Promise<void> {
  const { source, clusterId, headline, whatHappened, extractedText, prelimsFacts, mappings } =
    params;

  // Ensure sentinel parent brief exists so sources.brief_id FK is satisfied
  await db
    .prepare(
      `INSERT OR IGNORE INTO briefs (id, exam, subject, date_window, title, summary_json, created_at, cache_key, is_public)
       VALUES ('shared-ingestion', 'UPSC', 'Shared', '24h', 'Shared Ingestion Pool', '[]', ?1, 'shared-ingestion', 0)`
    )
    .bind(source.fetched_at)
    .run();

  // Ensure source exists uniquely by URL
  await db
    .prepare(
      `INSERT INTO sources (id, brief_id, title, url, domain, published_at, excerpt, extracted_json, fetched_at, publisher, freshness, verification_status)
       VALUES (?1, 'shared-ingestion', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
       ON CONFLICT(url) DO UPDATE SET
         extracted_json = COALESCE(excluded.extracted_json, sources.extracted_json),
         verification_status = CASE
           WHEN excluded.verification_status = 'extracted_verified' THEN 'extracted_verified'
           ELSE sources.verification_status
         END,
         fetched_at = excluded.fetched_at`
    )
    .bind(
      source.id,
      source.title,
      source.url,
      source.domain,
      source.published_at,
      source.excerpt,
      source.extracted_json,
      source.fetched_at,
      source.publisher,
      source.published_at !== "date not provided" ? "dated" : "undated",
      source.verification_status
    )
    .run();

  const existingSource = await db
    .prepare(`SELECT id FROM sources WHERE url = ?1 LIMIT 1`)
    .bind(source.url)
    .first<{ id: string }>();

  const sourceId = existingSource?.id ?? source.id;
  const contentItemId = `ci-${sourceId}`;

  await db
    .prepare(
      `INSERT INTO content_items (id, source_id, cluster_id, headline, what_happened, extracted_text, prelims_facts_json, source_url, source_domain, publisher, published_at, retrieved_at, freshness, verification_status)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
       ON CONFLICT(id) DO UPDATE SET
         extracted_text = COALESCE(excluded.extracted_text, content_items.extracted_text),
         verification_status = excluded.verification_status,
         retrieved_at = excluded.retrieved_at`
    )
    .bind(
      contentItemId,
      sourceId,
      clusterId,
      headline,
      whatHappened,
      extractedText,
      JSON.stringify(prelimsFacts),
      source.url,
      source.domain,
      source.publisher,
      source.published_at,
      source.fetched_at,
      source.published_at !== "date not provided" ? "dated" : "undated",
      source.verification_status
    )
    .run();

  const mappingStatements: D1PreparedStatement[] = [];
  for (const m of mappings) {
    mappingStatements.push(
      db
        .prepare(
          `INSERT INTO exam_content_mapping (id, content_item_id, exam_id, subject, relevance_score, why_it_matters, mains_angle, syllabus_tags_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
           ON CONFLICT(content_item_id, exam_id, subject) DO UPDATE SET
             relevance_score = excluded.relevance_score`
        )
        .bind(
          crypto.randomUUID(),
          contentItemId,
          m.examId,
          m.subject,
          m.relevanceScore,
          m.whyItMatters,
          m.mainsAngle,
          JSON.stringify(m.syllabusTags),
          source.fetched_at
        )
    );
  }

  if (mappingStatements.length > 0) {
    await db.batch(mappingStatements);
  }
}

export async function getPersonalizedContentForExam(
  db: D1Database,
  exam: ExamId,
  subject: string,
  limit = 6,
  sinceIso?: string
): Promise<BriefItem[]> {
  const cutoff =
    sinceIso ?? new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const rows = await db
    .prepare(
      `SELECT
         c.id, c.headline, c.what_happened, c.prelims_facts_json,
         c.source_url, c.source_domain, c.publisher, c.published_at,
         c.retrieved_at, c.verification_status,
         s.title AS source_title,
         m.why_it_matters, m.mains_angle, m.syllabus_tags_json, m.subject AS mapped_subject
       FROM exam_content_mapping m
       JOIN content_items c ON c.id = m.content_item_id
       JOIN sources s ON s.id = c.source_id
       WHERE m.exam_id = ?1
         AND (m.subject = ?2 OR m.relevance_score >= 0.7)
         AND c.retrieved_at >= ?4
       ORDER BY CASE WHEN m.subject = ?2 THEN 0 ELSE 1 END, m.relevance_score DESC, c.retrieved_at DESC
       LIMIT ?3`
    )
    .bind(exam, subject, limit, cutoff)
    .all<{
      id: string;
      headline: string;
      what_happened: string;
      prelims_facts_json: string;
      source_url: string;
      source_domain: string;
      publisher: string;
      published_at: string;
      retrieved_at: string;
      verification_status: "extracted_verified" | "excerpt_only";
      source_title: string;
      why_it_matters: string;
      mains_angle: string;
      syllabus_tags_json: string;
      mapped_subject: string;
    }>();

  return (rows.results ?? []).map((r) => ({
    id: r.id,
    headline: r.headline,
    what_happened: r.what_happened,
    why_it_matters: r.why_it_matters,
    exam,
    subject,
    syllabus_tags: JSON.parse(r.syllabus_tags_json) as string[],
    prelims_facts: JSON.parse(r.prelims_facts_json) as string[],
    mains_angle: r.mains_angle,
    source_title: r.source_title,
    source_url: r.source_url,
    source_domain: r.source_domain,
    publisher: r.publisher,
    published_at: r.published_at,
    fetched_at: r.retrieved_at,
    verification_status: r.verification_status,
  }));
}

export async function insertYouTubeResources(
  db: D1Database,
  videos: Array<YouTubeResource & { examTags: ExamId[] }>,
  retrievedAt: string
): Promise<void> {
  if (videos.length === 0) return;

  const statements = videos.map((v) =>
    db
      .prepare(
        `INSERT INTO youtube_resources (id, video_id, title, url, channel_name, published_at, duration, topic, exam_tags_json, retrieved_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(video_id) DO UPDATE SET
           retrieved_at = excluded.retrieved_at`
      )
      .bind(
        v.id,
        v.video_id,
        v.title,
        v.url,
        v.channel_name,
        v.published_at,
        v.duration,
        v.topic,
        JSON.stringify(v.examTags),
        retrievedAt
      )
  );

  await db.batch(statements);
}

export async function getYouTubeResourcesForExam(
  db: D1Database,
  exam: ExamId,
  limit = 4
): Promise<YouTubeResource[]> {
  const rows = await db
    .prepare(
      `SELECT id, video_id, title, url, channel_name, published_at, duration, topic
       FROM youtube_resources
       WHERE exam_tags_json LIKE ?1
       ORDER BY retrieved_at DESC
       LIMIT ?2`
    )
    .bind(`%"${exam}"%`, limit)
    .all<YouTubeResource>();

  return rows.results ?? [];
}

export async function insertMindcaseUsage(
  db: D1Database,
  usage: {
    id: string;
    requestId: string;
    endpoint: string;
    searchQuery: string | null;
    resultsReturned: number;
    pagesExtracted: number;
    videosReturned: number;
    estimatedChargeUsd: number;
    success: boolean;
    errorMessage: string | null;
    createdAt: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO mindcase_usage (id, request_id, endpoint, search_query, results_returned, pages_extracted, videos_returned, estimated_charge_usd, success, error_message, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
    )
    .bind(
      usage.id,
      usage.requestId,
      usage.endpoint,
      usage.searchQuery,
      usage.resultsReturned,
      usage.pagesExtracted,
      usage.videosReturned,
      usage.estimatedChargeUsd,
      usage.success ? 1 : 0,
      usage.errorMessage,
      usage.createdAt
    )
    .run();
}

export async function getDailyMindcaseUsageTotals(
  db: D1Database,
  utcDatePrefix: string
): Promise<{
  searchResultsUsed: number;
  extractedPagesUsed: number;
  youtubeVideosUsed: number;
  estimatedSpendUsd: number;
}> {
  const row = await db
    .prepare(
      `SELECT
         COALESCE(SUM(results_returned), 0) AS search_results,
         COALESCE(SUM(pages_extracted), 0) AS pages_extracted,
         COALESCE(SUM(videos_returned), 0) AS videos_returned,
         COALESCE(SUM(estimated_charge_usd), 0) AS total_usd
       FROM mindcase_usage
       WHERE created_at LIKE ?1`
    )
    .bind(`${utcDatePrefix}%`)
    .first<{
      search_results: number;
      pages_extracted: number;
      videos_returned: number;
      total_usd: number;
    }>();

  return {
    searchResultsUsed: Number(row?.search_results ?? 0),
    extractedPagesUsed: Number(row?.pages_extracted ?? 0),
    youtubeVideosUsed: Number(row?.videos_returned ?? 0),
    estimatedSpendUsd: Number((row?.total_usd ?? 0).toFixed(4)),
  };
}

export async function getRecentMindcaseUsageLogs(
  db: D1Database,
  limit = 15
): Promise<
  Array<{
    id: string;
    endpoint: string;
    search_query: string | null;
    results_returned: number;
    pages_extracted: number;
    videos_returned: number;
    estimated_charge_usd: number;
    success: number;
    created_at: string;
  }>
> {
  const rows = await db
    .prepare(
      `SELECT id, endpoint, search_query, results_returned, pages_extracted, videos_returned, estimated_charge_usd, success, created_at
       FROM mindcase_usage
       ORDER BY created_at DESC
       LIMIT ?1`
    )
    .bind(limit)
    .all<{
      id: string;
      endpoint: string;
      search_query: string | null;
      results_returned: number;
      pages_extracted: number;
      videos_returned: number;
      estimated_charge_usd: number;
      success: number;
      created_at: string;
    }>();

  return rows.results ?? [];
}

export async function getIngestionJobByDate(
  db: D1Database,
  jobDate: string
): Promise<{ id: string; status: string; completed_at: string | null } | null> {
  return await db
    .prepare(
      `SELECT id, status, completed_at FROM ingestion_jobs WHERE job_date = ?1 LIMIT 1`
    )
    .bind(jobDate)
    .first<{ id: string; status: string; completed_at: string | null }>();
}

export async function upsertIngestionJob(
  db: D1Database,
  job: {
    id: string;
    jobDate: string;
    status: "running" | "completed" | "partial" | "failed";
    clustersCompleted: number;
    resultsFetched: number;
    pagesExtracted: number;
    videosFetched: number;
    totalEstimatedUsd: number;
    errorSummary: string | null;
    startedAt: string;
    completedAt: string | null;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ingestion_jobs (id, job_date, status, clusters_completed, results_fetched, pages_extracted, videos_fetched, total_estimated_usd, error_summary, started_at, completed_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
       ON CONFLICT(job_date) DO UPDATE SET
         status = excluded.status,
         clusters_completed = excluded.clusters_completed,
         results_fetched = excluded.results_fetched,
         pages_extracted = excluded.pages_extracted,
         videos_fetched = excluded.videos_fetched,
         total_estimated_usd = excluded.total_estimated_usd,
         error_summary = excluded.error_summary,
         completed_at = excluded.completed_at`
    )
    .bind(
      job.id,
      job.jobDate,
      job.status,
      job.clustersCompleted,
      job.resultsFetched,
      job.pagesExtracted,
      job.videosFetched,
      job.totalEstimatedUsd,
      job.errorSummary,
      job.startedAt,
      job.completedAt
    )
    .run();
}

export async function insertFeedback(
  db: D1Database,
  params: {
    id: string;
    brief_id: string;
    rating: number;
    feedback_text: string | null;
    created_at: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO feedback (id, brief_id, rating, feedback_text, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5)`
    )
    .bind(
      params.id,
      params.brief_id,
      params.rating,
      params.feedback_text,
      params.created_at
    )
    .run();
}

export async function saveBriefForSession(
  db: D1Database,
  params: { id: string; sessionId: string; briefId: string; savedAt: string }
): Promise<void> {
  const existing = await db
    .prepare(
      `SELECT id FROM saved_items WHERE anonymous_session_id = ?1 AND brief_id = ?2 LIMIT 1`
    )
    .bind(params.sessionId, params.briefId)
    .first<{ id: string }>();

  if (existing) return;

  await db
    .prepare(
      `INSERT INTO saved_items (id, anonymous_session_id, brief_id, content_item_id, saved_at)
       VALUES (?1, ?2, ?3, NULL, ?4)`
    )
    .bind(params.id, params.sessionId, params.briefId, params.savedAt)
    .run();
}

export async function removeSavedBriefForSession(
  db: D1Database,
  sessionId: string,
  briefId: string
): Promise<void> {
  await db
    .prepare(
      `DELETE FROM saved_items WHERE anonymous_session_id = ?1 AND brief_id = ?2`
    )
    .bind(sessionId, briefId)
    .run();
}

export async function listSavedBriefsForSession(
  db: D1Database,
  sessionId: string,
  limit = 20
): Promise<
  Array<{
    brief_id: string;
    exam: string;
    subject: string;
    title: string;
    saved_at: string;
  }>
> {
  const rows = await db
    .prepare(
      `SELECT s.brief_id, b.exam, b.subject, b.title, s.saved_at
       FROM saved_items s
       JOIN briefs b ON b.id = s.brief_id
       WHERE s.anonymous_session_id = ?1
       ORDER BY s.saved_at DESC
       LIMIT ?2`
    )
    .bind(sessionId, limit)
    .all<{
      brief_id: string;
      exam: string;
      subject: string;
      title: string;
      saved_at: string;
    }>();

  return rows.results ?? [];
}

export async function insertStudyProgress(
  db: D1Database,
  params: {
    id: string;
    sessionId: string;
    briefId: string;
    quizScore: number;
    quizTotal: number;
    completedAt: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO study_progress (id, anonymous_session_id, brief_id, quiz_score, quiz_total, completed_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
    )
    .bind(
      params.id,
      params.sessionId,
      params.briefId,
      params.quizScore,
      params.quizTotal,
      params.completedAt
    )
    .run();
}

export async function insertGeminiUsage(
  db: D1Database,
  params: {
    id: string;
    model: string;
    purpose: string;
    inputTokens: number;
    outputTokens: number;
    estimatedChargeUsd: number;
    success: boolean;
    errorMessage: string | null;
    createdAt: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO gemini_usage (
         id, model, purpose, input_tokens, output_tokens,
         estimated_charge_usd, success, error_message, created_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
    )
    .bind(
      params.id,
      params.model,
      params.purpose,
      params.inputTokens,
      params.outputTokens,
      params.estimatedChargeUsd,
      params.success ? 1 : 0,
      params.errorMessage,
      params.createdAt
    )
    .run();
}

export async function getDailyGeminiUsageTotals(
  db: D1Database,
  utcDate: string
): Promise<{
  requestsUsed: number;
  inputTokensUsed: number;
  outputTokensUsed: number;
  estimatedSpendUsd: number;
}> {
  const row = await db
    .prepare(
      `SELECT
         COUNT(*) AS requests_used,
         COALESCE(SUM(input_tokens), 0) AS input_tokens,
         COALESCE(SUM(output_tokens), 0) AS output_tokens,
         COALESCE(SUM(estimated_charge_usd), 0) AS spend_usd
       FROM gemini_usage
       WHERE substr(created_at, 1, 10) = ?1`
    )
    .bind(utcDate)
    .first<{
      requests_used: number | null;
      input_tokens: number | null;
      output_tokens: number | null;
      spend_usd: number | null;
    }>();

  return {
    requestsUsed: Number(row?.requests_used ?? 0),
    inputTokensUsed: Number(row?.input_tokens ?? 0),
    outputTokensUsed: Number(row?.output_tokens ?? 0),
    estimatedSpendUsd: Number(Number(row?.spend_usd ?? 0).toFixed(6)),
  };
}

export async function getRecentGeminiUsageLogs(
  db: D1Database,
  limit = 20
): Promise<
  Array<{
    id: string;
    model: string;
    purpose: string;
    input_tokens: number;
    output_tokens: number;
    estimated_charge_usd: number;
    success: number;
    error_message: string | null;
    created_at: string;
  }>
> {
  const rows = await db
    .prepare(
      `SELECT id, model, purpose, input_tokens, output_tokens, estimated_charge_usd, success, error_message, created_at
       FROM gemini_usage
       ORDER BY created_at DESC
       LIMIT ?1`
    )
    .bind(limit)
    .all<{
      id: string;
      model: string;
      purpose: string;
      input_tokens: number;
      output_tokens: number;
      estimated_charge_usd: number;
      success: number;
      error_message: string | null;
      created_at: string;
    }>();

  return rows.results ?? [];
}

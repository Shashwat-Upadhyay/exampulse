-- ExamPulse Scenario B Migration: Shared Ingestion, 8 Exams, Accounting & YouTube Resources
-- Preserves all existing tables and data from 0001_init_schema.sql.

ALTER TABLE sources ADD COLUMN publisher TEXT;
ALTER TABLE sources ADD COLUMN freshness TEXT DEFAULT 'unknown';
ALTER TABLE sources ADD COLUMN verification_status TEXT DEFAULT 'excerpt_only';
CREATE UNIQUE INDEX IF NOT EXISTS idx_sources_url_unique ON sources (url);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  anonymous_session_id TEXT UNIQUE NOT NULL,
  preferred_exam TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exam_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  name TEXT NOT NULL,
  syllabus_json TEXT NOT NULL,
  UNIQUE (exam_id, name)
);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  cluster_id TEXT NOT NULL,
  headline TEXT NOT NULL,
  what_happened TEXT NOT NULL,
  extracted_text TEXT,
  prelims_facts_json TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_domain TEXT NOT NULL,
  publisher TEXT NOT NULL,
  published_at TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  freshness TEXT NOT NULL,
  verification_status TEXT NOT NULL,
  FOREIGN KEY (source_id) REFERENCES sources(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_content_items_retrieved
  ON content_items (retrieved_at DESC);

CREATE TABLE IF NOT EXISTS exam_content_mapping (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  relevance_score REAL NOT NULL DEFAULT 0.5,
  why_it_matters TEXT NOT NULL,
  mains_angle TEXT NOT NULL,
  syllabus_tags_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (content_item_id, exam_id, subject),
  FOREIGN KEY (content_item_id) REFERENCES content_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_exam_mapping_lookup
  ON exam_content_mapping (exam_id, subject, relevance_score DESC);

CREATE TABLE IF NOT EXISTS daily_briefs (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  brief_date TEXT NOT NULL,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (exam_id, subject, brief_date)
);

CREATE TABLE IF NOT EXISTS youtube_resources (
  id TEXT PRIMARY KEY,
  video_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  published_at TEXT NOT NULL,
  duration TEXT NOT NULL,
  topic TEXT NOT NULL,
  exam_tags_json TEXT NOT NULL,
  retrieved_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_youtube_topic
  ON youtube_resources (topic, retrieved_at DESC);

CREATE TABLE IF NOT EXISTS saved_items (
  id TEXT PRIMARY KEY,
  anonymous_session_id TEXT NOT NULL,
  brief_id TEXT NOT NULL,
  content_item_id TEXT,
  saved_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_progress (
  id TEXT PRIMARY KEY,
  anonymous_session_id TEXT NOT NULL,
  brief_id TEXT NOT NULL,
  quiz_score INTEGER NOT NULL DEFAULT 0,
  quiz_total INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mindcase_usage (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  search_query TEXT,
  results_returned INTEGER NOT NULL DEFAULT 0,
  pages_extracted INTEGER NOT NULL DEFAULT 0,
  videos_returned INTEGER NOT NULL DEFAULT 0,
  estimated_charge_usd REAL NOT NULL DEFAULT 0,
  success INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mindcase_usage_date
  ON mindcase_usage (created_at DESC);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id TEXT PRIMARY KEY,
  job_date TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL,
  clusters_completed INTEGER NOT NULL DEFAULT 0,
  results_fetched INTEGER NOT NULL DEFAULT 0,
  pages_extracted INTEGER NOT NULL DEFAULT 0,
  videos_fetched INTEGER NOT NULL DEFAULT 0,
  total_estimated_usd REAL NOT NULL DEFAULT 0,
  error_summary TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT
);

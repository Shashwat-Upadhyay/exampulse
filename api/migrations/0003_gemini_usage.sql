-- ExamPulse Gemini API Usage & Daily Budget Accounting

CREATE TABLE IF NOT EXISTS gemini_usage (
  id TEXT PRIMARY KEY,
  model TEXT NOT NULL,
  purpose TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_charge_usd REAL NOT NULL DEFAULT 0,
  success INTEGER NOT NULL DEFAULT 1,
  error_message TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gemini_usage_date
  ON gemini_usage (created_at DESC);

export interface Env {
  DB: D1Database;
  MINDCASE_API_KEY?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_MAX_REQUESTS_DAILY?: string;
  GEMINI_DAILY_CAP_USD?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  ALLOWED_ORIGIN?: string;
  DAILY_SPEND_CAP_USD?: string;
  EMERGENCY_STOP?: string;
  ADMIN_REFRESH_TOKEN?: string;
}

# ExamPulse Architecture

## System Layers

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React + Vite + TypeScript + Tailwind CSS | Responsive mobile-first PWA UI (`web/`) |
| Static Hosting | Cloudflare Pages | Serves `web/dist` |
| Backend API | Cloudflare Workers + TypeScript | Validates requests, enforces rate/budget limits, calls Mindcase (`api/`) |
| Persistent DB | Cloudflare D1 (SQLite) | Stores `briefs`, `sources`, `questions`, `api_usage`, `feedback` |
| Cache & Locks | Upstash Redis (`@upstash/redis/cloudflare`) | Hot brief cache, per-session/IP rate limits, generation locks |
| Live Discovery | Mindcase Web Search & Web Extract | Ranked search results, excerpts, and selective full-page extraction |
| Text Generation | Deferred (Gemini API) | Intentionally deferred; deterministic excerpt-based briefs are used in MVP |

## Browser / Server Boundary

1. The browser (`web/`) only communicates with the Worker API (`VITE_API_BASE_URL`).
2. No Mindcase or Upstash credentials are ever bundled into `web/`.
3. The Worker validates payloads with Zod, checks Upstash Redis rate limits and cache, acquires a short-lived generation lock, and queries Mindcase server-side.
4. Results are persisted in Cloudflare D1 and cached in Upstash Redis before returning to the client.

## Setup Assumptions & Dashboard Values Required

- **Cloudflare Account**: Required for Workers, D1 (`exampulse-db`), and Pages.
- **Cloudflare D1**: Database ID must be created via `npx wrangler d1 create exampulse-db --location=apac` and placed in `api/wrangler.jsonc` (or `wrangler.toml`).
- **Mindcase Console**: Live `MINDCASE_API_KEY` required in `api/.dev.vars` (local) and Wrangler secrets (prod).
- **Upstash Console**: Free-tier Redis `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` required in `api/.dev.vars` and Wrangler secrets.

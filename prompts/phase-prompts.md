# ExamPulse Build Phase Prompts

Saved reference of the build phases from the ExamPulse Build Handbook:

- **Phase 0**: Repository rules and implementation plan (`.venv`, `README.md`, `.gitignore`, `docs/`, `web/`, `api/`).
- **Phase 1**: Frontend foundation and responsive product shell (mock-first UI, UPSC/MPSC + 6 subjects, brief layout, MCQ preview, loading/empty/error states).
- **Phase 2**: Worker API, D1 schema and Redis foundation (`GET /api/health`, `GET /api/exams`, D1 migrations, repositories, Redis TTL + lock, CORS).
- **Phase 3**: Mindcase integration and cost controls (Web Search, selective Web Extract, deduplication, `api_usage` logging, daily spend cap, rate limits, Redis lock).
- **Phase 4**: Daily brief generation and exam relevance (source-grounded deterministic brief & MCQ generation; Gemini deferred).
- **Phase 5**: Connect frontend to Worker API, public share pages, 5-question challenge, one-tap feedback.
- **Phase 6**: Security, testing, deployment and monitoring.

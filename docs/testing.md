# ExamPulse Testing Guide

## Automated Unit Tests (Mocked Providers)

Run the API unit tests and typecheck without spending Mindcase credits:

```powershell
cd d:\My_Projects\ExamPulse\api
npm run typecheck
npm test
```

Run the frontend typecheck and production build:

```powershell
cd d:\My_Projects\ExamPulse\web
npm run typecheck
npm run build
```

## Test Coverage Checklist

- [x] All 8 examination configurations (`UPSC`, `MPSC`, `CA`, `Banking`, `NABARD`, `RBI`, `CDS`, `SSC`)
- [x] All 6 shared discovery clusters covering all 8 exams
- [x] Scenario B budget limits (`120` search, `8` extract, `10` YouTube, `$0.205/day`)
- [x] URL validation (`http:`/`https:` only) and missing/future date handling
- [x] HTML entity decoding (`&#x20;`, `&#x44;`, `&amp;`, `&quot;`, `&#8217;`)
- [x] Mindcase Web Search, YouTube Videos, and 429 rate-limit error handling (mocked)
- [x] Exam-specific brief titles & MCQ grounding (MPSC never shows UPSC headings)

## Controlled Local Integration Test

1. Apply both D1 migrations locally:
   ```powershell
   cd d:\My_Projects\ExamPulse\api
   npx wrangler d1 migrations apply exampulse-db --local
   ```
2. Start the Worker (`npx wrangler dev`) and frontend (`npm run dev` in `web/`).
3. Verify `GET http://localhost:8787/api/health` and `GET http://localhost:8787/api/usage`.
4. Trigger one controlled shared ingestion run:
   ```powershell
   Invoke-RestMethod -Method POST -Uri "http://localhost:8787/api/admin/ingest" -Headers @{ Authorization = "Bearer <ADMIN_REFRESH_TOKEN>" }
   ```
5. Select different exams (e.g., `MPSC`, `Banking`, `NABARD`) in `http://localhost:5173` and verify they reuse shared D1 content without extra Mindcase charges.

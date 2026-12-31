# Environment Variables Contract

Never commit real secrets. Copy the templates below into your local untracked files.

## Worker Local Secrets (`api/.dev.vars`)

```ini
MINDCASE_API_KEY=mk_live_replace_me
UPSTASH_REDIS_REST_URL=https://replace.upstash.io
UPSTASH_REDIS_REST_TOKEN=replace_me
ALLOWED_ORIGIN=http://localhost:5173
DAILY_SPEND_CAP_USD=1.00
# Future optional extension (not active in current build):
# GEMINI_API_KEY=replace_me_optional
```

## Production Worker Secrets (Wrangler)

Run inside `api/`:

```powershell
npx wrangler secret put MINDCASE_API_KEY
npx wrangler secret put UPSTASH_REDIS_REST_URL
npx wrangler secret put UPSTASH_REDIS_REST_TOKEN
```

## Frontend Public Config (`web/.env.local`)

```ini
VITE_API_BASE_URL=http://localhost:8787
```

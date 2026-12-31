# Deployment — beginner step by step (free)
You do these clicks yourself; nobody needs your passwords. Never paste secrets into GitHub code/chat.
## 1 GitHub
1. Create free GitHub account if needed. 2. New repository e.g. crypto-smart-terminal (private is fine; public gives more free Actions minutes). 3. Upload/push this whole folder. 4. Check Actions tab: CI audit should pass.
## 2 Cloudflare account + tools
1. Create free Cloudflare account. 2. On PC install Node.js 22+, unzip package, open terminal in folder. 3. Run: npm install  4. npx wrangler login (browser opens; approve).
## 3 Create free database/cache
Run: npx wrangler d1 create crypto-smart-terminal-db
Copy database_id into wrangler.jsonc replacing REPLACE_WITH_YOUR_D1_DATABASE_ID.
Run: npx wrangler kv namespace create CACHE
Copy id replacing REPLACE_WITH_YOUR_KV_NAMESPACE_ID. (KV optional but recommended; if you skip it, delete kv_namespaces block.)
Run: npm run db:migrate:remote

When upgrading an existing deployment to v1.3.0, run `npm run db:migrate:remote` again to apply the new `0002_indexes.sql` migration before or as part of deployment. The migration is versioned and safe to apply through Wrangler; do not delete the existing database.
## 4 Secrets
Create a long random APP_TOKEN yourself (password manager). Run: npx wrangler secret put APP_TOKEN  (paste only there)
Optional Telegram: create bot with @BotFather, message your bot once, get chat id, then:
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
## 5 Deploy
Run: npm run deploy
Open the printed https://crypto-smart-terminal.<your-subdomain>.workers.dev link on PC/mobile. Add to home screen (PWA).
Tap "Cloud: set token", enter same APP_TOKEN. Status should become Cloud sync ON. Add paper journal entry, open same link on phone, enter token, verify sync.
## 6 Optional private login + auto deploy
Cloudflare Zero Trust Access can protect the workers.dev/custom domain for only your email (free tier limits; may ask payment method). Keep APP_TOKEN too.
GitHub deploy workflow is MANUAL ONLY. To use it add repo secrets CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID, then Actions > Deploy Cloudflare > Run workflow.
## 7 Verify
Open /api/health (authConfigured/db true), board shows LIVE price, verdicts load, journal syncs, Manual/Audit tabs open. Cron runs 05 minutes after each 4H close and daily 00:05 UTC; snapshots/Telegram on verdict change to WATCH/PAPER SETUP.
## 8 Optional post-deploy smoke check
After deployment, from the project folder run `CST_BASE_URL=https://your-worker.your-subdomain.workers.dev npm run smoke`. This checks the public health/version endpoint, board payload and BTC daily candles. It does not authenticate against private journal APIs or replace manual browser testing.
## Troubleshooting
401 = token mismatch. 503 setup_required = APP_TOKEN secret missing. STALE = Binance unreachable/region; Worker proxy + Coinbase browser fallback label it; never trade stale. Deploy error database_id = placeholder not replaced.

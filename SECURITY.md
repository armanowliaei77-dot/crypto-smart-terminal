# Security notes

- `APP_TOKEN` belongs in the Cloudflare Worker secret store, never in the repository or frontend source.
- The browser stores a token you enter in `sessionStorage`, not persistent `localStorage`. Existing `cst_app_token` localStorage values are migrated to sessionStorage and removed from localStorage on load. The token remains accessible to scripts running in the same origin; sessionStorage is **not** an XSS defense. Use a trusted, updated device, optional Cloudflare Access, and rotate the Worker secret if you suspect exposure.
- Private APIs require a Bearer token. If `APP_TOKEN` is not configured, private endpoints fail closed with HTTP 503. Wrong or missing tokens receive HTTP 401.
- Telegram bot token/chat ID are Worker secrets only. No exchange API key is requested or stored, and the application does not send exchange orders.
- Export files include journal/settings/watchlist data. Store backups privately and do not upload them to public repositories.
- Keep GitHub Actions credentials in repository secrets only. Prefer a private repository if the code itself should not be public.

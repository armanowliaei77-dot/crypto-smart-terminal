# Backup / restore
In app: Journal backup export/import JSON + CSV. Cloud: GET /api/export with Authorization Bearer APP_TOKEN; restore POST /api/import (add "replace":true only if you intentionally replace journal). Code backup = GitHub repo + this ZIP. D1 data is yours in Cloudflare; export monthly and before migrations. Test restore on a second browser/profile.

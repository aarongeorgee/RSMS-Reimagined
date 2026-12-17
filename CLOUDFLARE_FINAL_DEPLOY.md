# Cloudflare S6 deployment

Use the existing Cloudflare account, D1 database and JWT_SECRET. No new database or account is required.

1. Record a D1 recovery bookmark and verify existing student, user, request, marks and attendance row counts. A Time Travel bookmark is a recovery point, not a verified exported backup. No destructive database operation is part of this release.
2. Apply `migrations/0003_s6_attendance.sql` and `migrations/0004_s6_workspace.sql` to the existing D1 database. These are idempotent and preserve historical rows; only the current semester metadata is updated to 6.
3. Run `pnpm verify:deploy`.
4. With CLI credentials authorized for both Workers, deploy API then frontend using `pnpm deploy:all`. The existing Git-connected frontend token is restricted to the web Worker: its build command is `pnpm run verify:deploy` and deploy command is `pnpm run deploy:web` on branch `s6-v5-upgrade`. Deploy API updates separately through the already authorized API Worker dashboard or an appropriately scoped existing CLI session. Do not reuse the web token to publish the API.
The deployment wrapper sets WRANGLER_CI_OVERRIDE_NAME to each explicit target. A web-only Cloudflare build token still cannot deploy the API; this restriction is preserved.

5. Smoke-test login, S6 attendance, timetable, calendar, workspace loading and PWA assets on the live frontend; compare preserved row counts.

With existing authorized CLI credentials, migrations can be applied using:

```sh
pnpm exec wrangler d1 execute rsms-db --remote --config wrangler.api.jsonc --file migrations/0003_s6_attendance.sql
pnpm exec wrangler d1 execute rsms-db --remote --config wrangler.api.jsonc --file migrations/0004_s6_workspace.sql
```

Do not reset the production database, execute the fresh-demo seed, replace accounts, remove JWT_SECRET, or delete historical tables/rows. A verified backup is mandatory before any future destructive change.

API: https://rsms-reimagined.aarongeorge186.workers.dev/api

Frontend: https://rsms-reimagined-web.aarongeorge186.workers.dev

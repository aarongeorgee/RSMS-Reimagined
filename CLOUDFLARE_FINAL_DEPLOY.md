# Cloudflare S6 deployment

Use the existing Cloudflare account, D1 database and JWT_SECRET. No new database or account is required.

1. Record a D1 recovery bookmark and verify existing student, user, request, marks and attendance row counts. A Time Travel bookmark is a recovery point, not a verified exported backup. No destructive database operation is part of this release.
2. Apply `migrations/0003_s6_attendance.sql` and `migrations/0004_s6_workspace.sql` to the existing D1 database. These are idempotent and preserve historical rows; only the current semester metadata is updated to 6.
3. Run `pnpm verify:deploy`.
4. Deploy API then frontend: `pnpm deploy:all`. Existing Git-connected builds can run build command `pnpm run verify:deploy` and deploy command `pnpm run deploy:all` on branch `s6-v5-upgrade` using the already configured build token.
5. Smoke-test login, S6 attendance, timetable, calendar, workspace loading and PWA assets on the live frontend; compare preserved row counts.

With existing authorized CLI credentials, migrations can be applied using:

```sh
pnpm exec wrangler d1 execute rsms-db --remote --config wrangler.api.jsonc --file migrations/0003_s6_attendance.sql
pnpm exec wrangler d1 execute rsms-db --remote --config wrangler.api.jsonc --file migrations/0004_s6_workspace.sql
```

Do not reset the production database, execute the fresh-demo seed, replace accounts, remove JWT_SECRET, or delete historical tables/rows. A verified backup is mandatory before any future destructive change.

API: https://rsms-reimagined.aarongeorge186.workers.dev/api

Frontend: https://rsms-reimagined-web.aarongeorge186.workers.dev

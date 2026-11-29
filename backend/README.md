# S6 API

`pnpm api` starts the local Express/SQLite API; production uses the same academic service through `worker/index.ts` on Cloudflare D1. `RSMS_DB_PATH` selects an isolated local database.

S6 endpoints are authenticated: `/api/s6/academic`, `/api/s6/attendance` (GET/PUT) and `/api/s6/workspace` (GET/PUT). Workspace PUT requires the last loaded revision; stale writes return 409. Student identity is always taken from the signed JWT. Active academic endpoints never read historical semester tables. Existing profiles and requests retain their authenticated routes. Database resets are disabled.

See the root README for data sources and limitations, and CLOUDFLARE_FINAL_DEPLOY.md for the additive production migration. Never reset or reseed an existing production database.

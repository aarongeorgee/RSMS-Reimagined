# S6 calendar edition — release gate

S6 is the default academic workspace. Calendar dates come from supplied November–March RSMS screenshots. 68 numbered academic days; these include exams/events. S5 remains an archive and the legacy API/database are unchanged. S6 attendance counts, hypothetical grades and mini-project notes are browser-local, not server-synced or official. The forecast excludes holidays, exams, ambiguous full-day events and affected afternoons; actual class status may differ. No personal data is committed.

Pending: authenticated server-side S6 storage and full migration, official detailed syllabus and assessment schedule, full build and browser tests, production deployment. Run `node --test scripts/s6-data.test.mjs`, `pnpm run verify`, `pnpm run build`, smoke-test S6 and S5 on desktop/mobile, then `pnpm run deploy:web` with authorized Cloudflare credentials. Do not reset or deploy the legacy API for this frontend release.

# S6 preview — release gate

Source: supplied S6 CS A timetable (November 2026) and official RSET 2023 curriculum. Elective: Software Architecture. The preview adds semester-isolated read-only course/timetable views and temporary attendance/SGPA calculators. It does not modify the S5 API or database. No personal records added.

Pending: verified module-wise syllabus, academic calendar, assessment dates, account-scoped S6 persistence, backend attendance forecasting, real marks, project workspace and full production/browser tests. Do not represent calculators as official results. Existing shared services and profile still use legacy demo data.

Before deployment: run `node --test scripts/s6-data.test.mjs`, `pnpm run verify`, `pnpm run build`, browser smoke-test S6 and S5 on mobile and desktop. For a verified frontend-only release use the configured Cloudflare deployment command `pnpm run deploy:web` with authorized credentials; do not deploy or reset the API database for this preview.

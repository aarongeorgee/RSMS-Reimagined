# S6 V5.0 release validation

Active academic data and UI are S6 only. Software Architecture is fixed as the elective. Existing database academic history is retained but has no active UI/API access. Reset routes and local reset scripts are disabled. Startup no longer overwrites existing profiles or credentials.

Validation command: `pnpm verify:deploy`.

The release tests cover timetable and credits, India date boundaries, holidays/exams/event afternoons, per-period attendance, substitutions/cancellations/duty, forecasts, SGPA, persisted workspaces, stale-write rejection, distinct-student isolation, JWT rejection and login, request ownership, Express HTTP parity, idempotent non-destructive migration, PWA asset presence, offline navigation and API-cache exclusion. TypeScript, ESLint and the production build are required.

Source limits: detailed module syllabus, per-subject exam allocations and department project review dates are unavailable. The interface labels self-recorded data and personal syllabus progress clearly. No invented institutional results, attendance, fee statements or project review schedules are seeded.

Production pre-migration row counts observed: students 1, users 2, historical attendance entries 86, historical marks 14, requests 6. A D1 Time Travel bookmark was recorded before migration. No destructive operation or database reset is authorized by this release.

## Production migration — 29 November 2026

Migrations 0003 and 0004 applied through the existing authorized Cloudflare D1 console. Post-migration row counts match all five pre-migration counts above. New S6 attendance and workspace tables are empty; the student semester is 6 and migration marker 0004 is present. No historical rows were deleted.

Local release gate passed: 15 academic/attendance/workspace/PWA/deployment tests, five bundled Worker API tests and one Express HTTP integration test (21 total), plus TypeScript, ESLint and production build. Cloudflare frontend builds now track s6-v5-upgrade and run the same gate before deploying the web Worker. The existing frontend build token is limited to that Worker; the API was deployed separately through the existing authorized dashboard.

## Live acceptance checks

The tested API bundle was pasted into the existing API Worker editor, copied back through the editor UI, verified byte-for-byte against the bundled test artifact, and deployed as API version 18d6016f. Frontend version 6493e223 serves the S6-only UI. Live checks verified S6 workspace and attendance loading, empty initial attendance, future-entry protection, Friday timetable, calendar/examination dates, SGPA 8.50 for seven A grades, and draft retention across academic-page navigation. Test grades were discarded without saving production data.

At 390 px width, dashboard and syllabus pages have no page overflow. Mobile navigation, syllabus controls and examination details were checked; the viewport was restored. The fresh acceptance tab reported no browser-console errors or active error alerts. No active historical-semester selector or legacy subjects were present. PWA installation assets, cache isolation and offline shell behavior passed automated tests. Detailed module text and subject-wise examination allocations remain source limitations rather than fabricated content.

## Original UI restoration

Restored the original RSMS Reimagined dashboard cards, timetable rows, attendance overview/daily-log/planner/forecast/history screens, academic calendar, marks-table layout, examination cards, notice cards, mentoring banner and fee/resource layouts from the pre-migration UI. The sidebar again uses its original navigation; syllabus, mini-project and SGPA tools are available inside existing sections. Only S6 data and the current authenticated ledger feed the restored views. No backend or production database changes are required by this correction. Three additional adapter regression tests cover empty attendance, actual subject substitutions and term-bounded forecasts (24 automated tests total).

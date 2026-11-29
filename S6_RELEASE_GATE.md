# S6 V5.0 release validation

Active academic data and UI are S6 only. Software Architecture is fixed as the elective. Existing database academic history is retained but has no active UI/API access. Reset routes and local reset scripts are disabled. Startup no longer overwrites existing profiles or credentials.

Validation command: `pnpm verify:deploy`.

The release tests cover timetable and credits, India date boundaries, holidays/exams/event afternoons, per-period attendance, substitutions/cancellations/duty, forecasts, SGPA, persisted workspaces, stale-write rejection, distinct-student isolation, JWT rejection and login, request ownership, Express HTTP parity, idempotent non-destructive migration, PWA asset presence, offline navigation and API-cache exclusion. TypeScript, ESLint and the production build are required.

Source limits: detailed module syllabus, per-subject exam allocations and department project review dates are unavailable. The interface labels self-recorded data and personal syllabus progress clearly. No invented institutional results, attendance, fee statements or project review schedules are seeded.

Production pre-migration row counts observed: students 1, users 2, historical attendance entries 86, historical marks 14, requests 6. A D1 Time Travel bookmark was recorded before migration. No destructive operation or database reset is authorized by this release.

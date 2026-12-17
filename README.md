# RSMS Reimagined V5.0 — Semester 6

A premium S6 CS A workspace with the Software Architecture elective. Classes run from **30 November 2026 through 9 March 2027**, in Asia/Kolkata time. The existing portal layout, theme controls, mobile navigation, icons and animation preferences are preserved.

## Academic workspace

- Calendar-aware dashboard and the supplied November 2026 timetable.
- Authenticated daily period attendance, substitutions, duty, cancellations, subject summaries, history and forecasts. No attendance is assumed present. ML theory and lab are combined into one attendance total; ML’s five credits include its lab.
- Attendance planning counts only confirmed, upcoming, unrecorded periods (including today before the period starts). Leave projections assume all other upcoming periods through the chosen date are attended. Started but unrecorded scheduled periods are flagged, never assumed present. Forecasts refresh with the current ledger and display unavailable percentages when no denominator exists.
- Server-saved self-recorded assessments, credit-weighted SGPA planning, syllabus progress, project notes and milestones. Updates use optimistic revisions to prevent overwriting another device’s edits.
- Eight S6 courses; Software Architecture is the only elective. Seven credit-bearing courses total 22 credits. UHV is pass/fail and excluded from SGPA.
- Academic calendar through April, including Internal 1, ESE registration, theory start and practical completion dates. No subject-wise examination times or hall tickets are fabricated.
- Installable PWA, cached static shell and assets, network-first updates. Authenticated/API responses are never cached. Editing requires a working API connection; failed saves are shown and edits stay in the open tab.

The application has no semester selector or historical academic interface. Existing database history remains preserved and is not exposed through active academic endpoints. Reset operations are disabled.

## Sources and precise limits

Timetable: supplied **S6 CS A** PDF, effective November 2026. Calendar: supplied monthly screenshots and even-semester academic plan. The plan’s S6 final feedback deadline is **8 March 2027**. The monthly screenshots number **68** days, while the plan lists **67** working days (56 instructional + 6 examination + 5 extracurricular). Both facts are shown; neither is used as a substitute for actual period attendance.

Credits and course codes: [RSET 2023 CS curriculum](https://rajagiritech.ac.in/Home/Curriculum/index.php?id=B.Tech_2023_CS). SGPA and grade points: [RSET 2023 regulations](https://www.rajagiritech.ac.in/Home/pdf/B%20Tech%202023%20regulations.pdf). The regular-course scale is S=10, A+=9, A=8.5, B+=8, B=7.5, C+=7, C=6.5, D=6, P=5.5, F=0. Failed courses stay in the denominator.

Detailed S6 module text is not supplied in this repository and the linked curriculum entries do not expose it. The syllabus page deliberately supplies course information, the authoritative curriculum link and five personal progress units, rather than inventing an official module syllabus. Department examination allocations and project review dates remain pending publication. Entries are personal records, not an official RSMS integration.

## Development

Requires Node >=22.13 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev:full
```

Web: http://localhost:5173. API: http://localhost:5001/api. Local demos use `demo@rsms.local` or `faculty@rsms.local`, password `demo123`. They represent the same demo student. Existing database accounts and passwords are never reseeded. `RSMS_DB_PATH` selects a separate local SQLite database for tests. Production uses the existing D1 binding and JWT secret.

## Verification

```sh
pnpm verify:deploy
```

Runs academic/attendance/calendar/SGPA/PWA and additive migration tests, bundled Worker authentication and account-isolation tests, Express HTTP integration tests, TypeScript, ESLint and the production build. Test databases are disposable and isolated from production.

## Deployment

See [CLOUDFLARE_FINAL_DEPLOY.md](CLOUDFLARE_FINAL_DEPLOY.md). API and frontend are separate Workers; deploy the API before the frontend. Apply migrations 0003 and 0004 additively first. Do not run seed.sql or schema.sql against an existing production database, reset it, or delete historical records. Any future destructive operation requires a separately verified backup.

# CLAUDE.md

Back-of-house labor planner for one restaurant kitchen. Vite + React + TypeScript, Vitest.
Browser-only: no server, no login, no analytics, no network calls (ask Evan before adding any).
Read `PROGRESS.md` first for status, decisions and open questions. `PLAN.md` is the approved design.

## Commands
- `npm run dev` — local app at http://localhost:5173
- `npm test` — unit tests (Vitest)
- `npm run typecheck` — `tsc -b` (app, tests, and Node scripts have separate tsconfigs)
- `npm run build` — typecheck + production build to `dist/`
- `npm run samples` — regenerate fake stand-in files in `samples/stand-in/`
All three of test / typecheck / build must pass before committing.

## Where things live
- `src/calc/` — all math as pure functions (no React, no storage). Tested. `forecastDay` in `forecast.ts`
  is the single swap point for smarter forecasting. Plan edits in `planEdits.ts` return new plans and touch only what they name.
- `src/storage/` — the only code that touches IndexedDB, behind `AppStorage` (`types.ts`). Backup/restore in `backup.ts`.
- `src/import/` — DRAFT stand-in import (CSV/xlsx: date,hour,sales,order_type). The only code that knows file layouts.
  When the real Toast export arrives, change only this folder (see README).
- `src/features.ts` — `SALES_IMPORT_ENABLED` (off): hides the import screens and tutorial steps. Backup/Restore is separate and stays on.
- `src/i18n/` — `en.ts` defines keys; `es.ts` is typed `Messages`, so a missing Spanish key fails the build.
  No UI text in components: always `t('key')`. Format numbers/money/dates via `fmt` (Intl, `en-US`/`es-US`).
- `src/ui/` — screens. Plan session state (`ui/plan/session.tsx`) sits above routes so tab switches keep edits.
- `src/ui/tutorial/` — guided tutorial. Runs a second copy of the real app on a separate practice database
  (`dtf-labor-planner-practice`) with made-up sales. Steps in `steps.ts` point at `data-tour="…"` markers on the screens;
  text is `tour.step.<id>.*` in the language files (`[[some.key]]` = that label in bold). **When a screen changes, update its step.**
- `src/calc/departments.ts` — upgrades settings/plans saved before the 2026-12-27 department split.
- `src/calc/wholeDay.ts` — a day is one block (no AM/PM since 2026-12-28); converts older settings/plans on load, totals unchanged.
  The math still takes a list of blocks; the screens assume one.
- `src/defaults.ts` — default settings; section %s are PLACEHOLDERS.

## Conventions
- Dates are `YYYY-MM-DD` strings; date math in UTC (`calc/dates.ts`).
- Hours: suggestions rounded per section-day, then split across blocks by largest remainder; totals summed in hundredths.
- Fix code, not test expectations; if an expectation is wrong, say why.
- **Real sales data never goes in git.** `samples/real/` is git-ignored; `samples/stand-in/` holds only fake data.
- Ask Evan before: global installs, pushing, deploying, deleting files you didn't create, adding network calls.

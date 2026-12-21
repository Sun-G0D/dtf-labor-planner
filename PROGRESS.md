# PROGRESS

Picks up from `PLAN.md` (approved by Evan 2026-12-20). Update this file at every stage.

## Decisions confirmed by Evan
- Prep / Dumplings AM-PM timing: **leave to manual edits** in v1 (one split per day, all sections).
- Week starts **Monday** by default (any start date can be picked).
- **One saved plan per week**; saving again overwrites after a confirmation.
- SheetJS installed from `cdn.sheetjs.com` (one-time, at install; recorded with an integrity hash in `package-lock.json`).

## Stages
- [x] 0. Scaffold: git, Vite + React + TS config, `.gitignore` (incl. `samples/real/`)
- [x] 1. calc + forecast, with tests (`src/calc/`)
- [x] 2. storage (`src/storage/`), Backup → Restore test
- [x] 3. screens (Plan, Sales history, Settings, print view; import panel comes in stage 4)
- [x] 4. import (`src/import/`, draft) + stand-in samples (`npm run samples`)
- [ ] 5. i18n polish
- [ ] 6. Done check + browser walkthrough + `CLAUDE.md`

## Notes for the next session
- Forecast = average of the most recent N same-weekdays found in stored history *before* the date
  (not strictly "the last N calendar weeks"), so a plan made weeks ahead or with gaps still gets a forecast.
  The basis lists the dates used.
- Rounding: section-day hours rounded first, then split across blocks with largest remainder
  (ties → earlier block). Totals are sums of shown cells, computed in hundredths of an hour.
- Manually typed cell values are kept exactly as typed (not snapped to 0.25).
- Meter status compares in whole cents. Exactly at the ceiling = "Close"; above = "Over".

## Ideas for later (out of scope for v1)
- Per-section AM/PM split (e.g. Prep mostly AM). Evan: manual edits for now.
- Per-section hourly rates.
- Hourly blocks for peak scheduling (data model already uses a list of blocks).
- Smarter forecasting (swap `forecastDay` in `src/calc/forecast.ts`).
- Forecast vs. actual comparison (forecasts are stored with each saved plan).

## Open questions
- Which Toast sales figure (net or gross) matches the kitchen manager's spreadsheet? Field is `sales` throughout.
- Real Toast export layout — waiting for a sample.

## Storage notes (stage 2)
- IndexedDB database `dtf-labor-planner`, stores: settings, daily, hourly (one record per date), imports, plans (key = weekStart).
- Each date has one source; newest wins. Import replaces any stored date it contains; a typed total replaces imported data incl. hourly rows.
- Backup file format: `{ format: "dtf-labor-planner-backup", schemaVersion: 1, exportedAt, data }`. Restore replaces everything in one transaction.

## Screen notes (stage 3)
- Plan session state lives above the screens (`src/ui/plan/session.tsx`), so switching tabs keeps unsaved edits.
  An unsaved plan nobody has edited follows new settings/imports automatically; otherwise a banner offers "Update suggestions".
- Saving the plan you opened updates it with no prompt. The overwrite confirmation appears only if a *different*
  saved plan for that week exists (e.g. saved from another tab). Evan approved "overwrite after confirmation" — revisit if he wants a prompt every time.
- The meter is a bar pinned to the bottom on all screen sizes (PLAN.md said top-right on desktop; the bottom bar was simpler and always visible).
- Phone: one-day view by default; wide screens (≥900px): whole-week grid. Both can be switched.
- Confirmations use an in-page dialog, not the browser's confirm().

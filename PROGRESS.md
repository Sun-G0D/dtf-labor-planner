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
- [x] 5. i18n polish (translation tests, Spanish checked at 375px, nav fits in Spanish)
- [x] 6. Done check + browser walkthrough + `CLAUDE.md` (2026-12-20)

## Changes after version 1 (2026-12-27)
From Evan's session with a Spanish-speaking manager:
- **Departments:** "Restrooms & dishwashing" is now Dishwashing and Bathrooms, and Noodles is new. All %s are still placeholders:
  Dishwashing 1.0 + Bathrooms 0.3 (was 1.3), Wok 1.2 + Noodles 0.8 (was Wok 2.0), so the total stays 9.5 %.
- Devices with saved settings upgrade on load (`src/calc/departments.ts`); the total % never changes. If wok already had a
  real %, Noodles starts at 0 %. Saved plans change only on "Update suggestions": hours typed for the combined section are
  divided between the two, and its training/extra entries go to Dishwashing.
- **Tutorial:** 30 steps in 5 chapters, EN/ES, with "try it" tasks on the real screens and made-up data. Remembers where the
  person stopped. Offered once on an empty app; always available from the header. Real data and unsaved work are untouched.
- Checked in Chrome: all 30 steps at desktop width (EN, then ES) and in a 375px frame (ES). Not checked on a real phone.

## Status: version 1 complete — waiting on
1. A real Toast export (put it in `samples/real/`, never commit it) → rewrite `src/import/` only.
2. Net vs. gross sales confirmation from the kitchen manager.
3. The kitchen manager's real section percentages (Settings page; placeholders are tagged).
4. Native-speaker review of `src/i18n/es.ts` (word choices listed at the top of the file). A manager has gone through the app
   with Evan (2026-12-27), but the tutorial text (`tour.*`) and the names Fideos / Lavaplatos / Baños are newer than that.
5. (Done 2026-12-20) Hosted on GitHub Pages: https://sun-g0d.github.io/dtf-labor-planner/
   Public repo https://github.com/Sun-G0D/dtf-labor-planner (Evan chose public, as-is, incl. BUILD_BRIEF.md).
   Every push to main runs tests + build and redeploys. Still ask Evan before pushing.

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

## Verified by hand in Chrome (2026-12-20, dev server)
Import four-weeks.csv → forecast "avg of 4 Mondays" + hourly split → edit/reset cells → training/extras until
OK → Close → Over → Spanish → save → reload (language and plan kept) → move week → reopen from saved list.
Also: re-import shows replaced dates; bad-rows.csv lists rows and imports nothing; 375px layout in both languages;
print layout (simulated by applying the print CSS on screen, not via a real print dialog).
NOT clicked in the browser: Backup download / Restore (covered by the round-trip unit test), Settings save.

## Known rough edges
- Tab from an edited cell goes to its ↺ reset button before the next cell (keeps reset keyboard-reachable).
- Holidays (e.g. Dec 24/25) forecast like normal days; the manager overrides them.
- Main bundle ~310 KB (93 KB gzipped); SheetJS (~357 KB) loads only when importing.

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

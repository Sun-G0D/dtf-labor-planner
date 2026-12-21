# PLAN — Back-of-house labor planner, version 1

Status: **draft, waiting for Evan's okay.** No app code is written until then.

This plan follows `BUILD_BRIEF.md`. Where I had to make a choice the brief leaves open, it is marked **Decision**. Things I think are wrong or unclear in the brief are under "Things I want to flag" at the end, with questions.

---

## 1. Tools and libraries

Checked on 2026-12-20. Node 26.15 and npm 11.6 are installed, and so is git 2.40. Nothing needs installing globally.

| Purpose | Choice | Why |
|---|---|---|
| App | Vite 8 + React + TypeScript | As the brief asks. |
| Tests | Vitest 5 | As the brief asks. Runs the calc tests without a browser. |
| IndexedDB | `idb` 8.0.4 | A tiny (~1 KB) wrapper around the browser's database. Written by a Chrome engineer and updated in October 2026. It turns the awkward built-in API into normal `await` code. |
| IndexedDB in tests | `fake-indexeddb` (dev only) | An in-memory copy of IndexedDB, so the Backup → Restore test runs in Node. |
| Excel and CSV reading | SheetJS Community Edition **0.20.3** | Reads .xlsx, .xls and .csv with one API, handles workbooks with several sheets (which the Toast export has), and can also *write* .xlsx, which I need to create the stand-in sample file. **Install note:** SheetJS no longer publishes to the npm registry. The `xlsx` package there is stuck at 0.18.5, an old version with known security fixes missing. Their docs (checked today) say to install from their own server: `npm i --save https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`. That download happens once, at install time. The app itself makes no network calls. |
| Translations | No library | A small typed hook (about 40 lines). It's enough for two languages and keeps dependencies down. |
| Routing | No library | Three screens, so a simple `#/plan`, `#/history` and `#/settings` hash switch is enough. |
| Fonts and icons | System fonts, inline SVG | No Google Fonts or CDN, because those would be third-party network calls. |

The alternative to SheetJS is `read-excel-file`, which is on the normal npm registry and actively maintained. But it only reads .xlsx (not .xls or CSV), and I'd need a second library to write the sample file. I recommend SheetJS. **I need your okay for the install-from-their-server step.**

---

## 2. Folder layout

```
src/
  calc/          pure math, with no React and no storage. Fully unit-tested.
    dates.ts       week days, weekday of a date, "YYYY-MM-DD" helpers (time-zone safe)
    rounding.ts    roundTo(x, 0.25), splitting a total across blocks exactly
    budget.ts      core and ceiling dollars and hours for a week's sales
    forecast.ts    forecastDay(history, date, settings) -> { sales, basis }
    split.ts       suggestSplit(hourly, date, settings) -> block shares + basis
    plan.ts        builds the full grid: suggested vs. edited values, totals
    meter.ts       core %, total %, hours left, status (ok / close / over)
    *.test.ts
  storage/       the only code that touches IndexedDB
    types.ts       the Storage interface (what the app is allowed to ask for)
    idb.ts         the IndexedDB version of it
    backup.ts      export everything to JSON, restore from JSON
    *.test.ts
  import/        DRAFT. The only code that knows about file layouts
    parse.ts       file -> normalized SalesRecord[] + problems found
    standIn.ts     the stand-in layout: date,hour,sales,order_type
    *.test.ts
  i18n/
    en.ts          English strings (the "source of truth" for keys)
    es.ts          Spanish strings, typed so a missing key fails `tsc`
    index.tsx      useT() hook, language toggle, Intl formatters
  ui/
    App.tsx, Header.tsx, Nav.tsx
    plan/          PlanPage, WeekPicker, ForecastRow, SplitRow, HoursGrid,
                   ExtrasList, Meter, PrintView
    history/       HistoryPage, ImportPanel, ManualEntry, StoredDates, BackupRestore
    settings/      SettingsPage, SectionsEditor
    common/        NumberInput, Button, ConfirmDialog, etc.
  defaults.ts    default settings (placeholder section %s clearly labeled)
samples/
  stand-in/      small fake CSV and .xlsx files for testing the import
  real/          git-ignored. Real Toast exports go here and never get committed
```

---

## 3. Data model

All amounts are plain numbers: dollars for sales, hours for labor, and percentages written as `9.5`, meaning 9.5%. Dates are strings like `"2026-12-21"`. That avoids time-zone bugs, where a date shifts by a day near midnight.

### Settings
```ts
Settings {
  hourlyRate: 26.00
  coreTargetPct: 9.5
  ceilingPct: 16.1
  warningMarginPts: 1.0        // yellow when within this many points of the ceiling
  roundingIncrement: 0.25      // hours
  forecastWeeks: 4             // N
  blocks: [                    // time blocks of the day, in order
    { id: "am", name: { en: "AM", es: "AM" }, startHour: 0 },
    { id: "pm", name: { en: "PM", es: "PM" }, startHour: 16 }   // 16 = 4:00 PM, the cutoff setting
  ]
  defaultSplitPct: { am: 40, pm: 60 }
  sections: [                  // ordered. PLACEHOLDER %s until the kitchen manager replaces them
    { id, name: { en, es }, pctOfSales: 2.0, placeholder: true }, ...
  ]
}
```
Each block owns the hours from its `startHour` until the next block starts. So the "cutoff" setting is simply the PM block's start hour. Later, hourly blocks are just a longer list, and nothing else in the app changes.

### Sales history (two kinds, one rule)
```ts
DailySales  { date, sales, source: "import" | "manual", importId? }   // one per date
HourlySales { date, hour, sales, orderType?, importId }               // many per date
```
- **Forecasting reads only `DailySales`.** An import writes both: it stores the hourly rows and also the day's total, which is the sum of those rows.
- **AM/PM suggestions read only `HourlySales`.**
- **Decision: each date has one source, and the newest entry wins.** Re-importing a date replaces that date's rows and lists which dates were replaced. If the manager types a daily total for a date that came from an import, the app asks first. Then it replaces the imported total and removes that date's hourly rows, so the two never disagree.
- In the code, the place where `sales` is read gets the comment the brief asks for: *net vs. gross is not confirmed yet.*

### Import records
```ts
ImportRecord { id, fileName, importedAt, dateFrom, dateTo, rowCount, replacedDates[] }
```

### Week plan (saved)
```ts
WeekPlan {
  weekStart: "2026-12-21"        // one saved plan per week start
  createdAt, updatedAt
  settingsSnapshot: Settings     // the numbers in force when the plan was made
  days: [ x7 {
    date,
    forecast: { sales, basis },  // stored as forecast, so we can compare to actuals later
    salesOverride?: number,      // the manager's typed number, if any
    splitOverridePct?: { am, pm }
  } ]
  cellOverrides: { "sectionId|date|blockId": hours }   // only the cells the manager edited
  extras: [ { id, date, hours, type: "training" | "extra", sectionId?, note? } ]
}
```
Only the manager's *changes* are stored, and everything else is recalculated. This is what makes "reset to suggested" simple: resetting a cell, a day or the week just deletes the matching overrides.

**Decision: a plan keeps the settings it was made with.** If the hourly rate changes in March, a January plan still shows January's numbers. When current settings differ from a plan's snapshot, the plan screen shows a note with an "Use current settings" button. The button recalculates the suggested cells and never touches edited ones.

---

## 4. The math (all in `src/calc/`)

1. **Budget for the week.** Week sales = the sum of the 7 days, using the override where there is one. Core $ = sales × 9.5%, and ceiling $ = sales × 16.1%. Hours are dollars ÷ rate. Cushion = (ceiling $ − core $) ÷ rate.
2. **Forecast.** `forecastDay(history, date, settings)` looks back up to N weeks for the same weekday and averages the days it finds. It returns, for example, `{ sales: 8123.50, basis: { kind: "average", count: 3, weekday: 6 } }`, which displays as "avg of 3 Saturdays". With no history it returns `{ sales: null, basis: { kind: "none" } }`, and the screen asks the manager to type the number. Smarter models later replace only this function.
3. **Split suggestion.** For each block, the app takes that block's share of the weekday's sales. It averages over the same N weeks and uses only days that have hourly data. If there are none, it uses the default 40/60. The basis is shown, for example "from 3 Saturdays of hourly sales" or "default".
4. **Hours per cell.**
   - Day × section hours = day sales × section % ÷ rate, **rounded to 0.25**.
   - That rounded number is then divided across the blocks by the split %. Each block is also rounded to 0.25, using the "largest remainder" method so **the blocks always add back exactly to the day's rounded total**. For example, 9.50 h at 40/60 is 3.75 AM + 5.75 PM, not 3.80 + 5.70.
   - Every total on screen (section, day, block, week) is the sum of the cells shown. So the screen always adds up.
5. **Meter.** Core hours = the sum of the grid. Total hours = core + training and extras. Core % and total % = hours × rate ÷ week sales. Hours left = ceiling hours − total hours.
   - **Status:** `Over` (red) if total % > ceiling. `Close` (yellow) if total % ≥ ceiling − margin. Otherwise `OK` (green). Exactly 16.1% counts as "Close", not "Over", and exactly 15.1% is "Close". The comparison is done in cents, so floating-point noise can't flip a boundary.
   - If week sales are 0 or missing, percentages show "—" and the status reads "Needs sales forecast", not a misleading green.
   - The meter also shows each day's core % and total %, for information only.

---

## 5. Screens

A persistent header holds the app name, the three tabs (Plan · Sales history · Settings) and the **EN / ES** toggle. It is phone-first and works at 375 px wide, with tap targets at least 44 px. It uses plain colors with good contrast, and status always comes with a word as well as a color.

### Plan a week (main)
- **Week picker:** a date field plus ◀ ▶ buttons, and a list of saved plans to reopen.
- **Days:** a row of 7 day tabs. Each tab shows the weekday, the date, the forecast and the day's hours.
- **Day view (phone):** the selected day shows:
  - Forecast sales (editable), with its basis ("avg of 3 Saturdays"). If overridden, it shows an **"Edited"** badge and a reset link.
  - Split % per block (editable. With 2 blocks, editing AM sets PM to 100 − AM), with its basis and a reset link.
  - The grid: **sections as rows × blocks (AM, PM) as columns**, plus a day total column. Tap a cell to type. Edited cells are visibly marked (tinted background plus a dot, and the word "edited" for screen readers), each with its own reset.
  - A "Reset this day to suggested" button.
- **Week view (wider screens):** the full 5 sections × 7 days × 2 blocks table on one screen. On a phone that table would be about 70 cells wide, which is unusable, so a phone gets the day view plus a compact week summary (hours per section per day).
- **Training & extras:** a list with an "Add" form (day, hours, type, optional section, optional note), plus edit and delete.
- **Meter:** pinned to the bottom of the screen on phones and to the top-right on desktop. It shows core % vs 9.5%, total % vs 16.1%, hours left, and the status word plus color. It updates on every keystroke.
- **Actions:** Save, "Reset whole week to suggested" (asks to confirm), and Print.
- **What changes when you edit (Decision, please confirm):**
  - Editing a **cell** changes only that cell.
  - Editing a day's **forecast** or **split** recalculates that day's *suggested* (unedited) cells, because those are based on it. Cells the manager typed by hand never change on their own.
- **Print view:** a print stylesheet. Printing or saving as PDF gives the full week table, the extras list, the budget and meter numbers, and the week's date range, with no buttons or nav.

### Sales history
- **Import:** pick a CSV or .xlsx file. If any row is bad (wrong date, hour not 0–23, missing sales), **nothing is imported** and the screen lists the bad rows with row numbers. On success it says, for example, "Imported 14 days (Dec 1 – Dec 14). Replaced: Dec 1, Dec 2."
- **Type daily totals:** a date and an amount.
- **Stored dates:** a list grouped by month. Each date shows its total and where it came from (imported or typed), plus whether hourly data exists. Each date can be deleted.
- **Past imports:** file name, date range, and when it was imported.
- **Backup / Restore:** Backup downloads one `.json` file with everything. Restore loads such a file after a clear warning that it replaces what's on this device. The page explains in plain words that data lives only in this browser on this device, and that Backup is how to move it or keep it safe.

### Settings
- Rate, core target, ceiling, warning margin, rounding increment, N weeks, AM/PM cutoff hour, and default split.
- **Sections editor:** name in English and in Spanish, % of sales, ▲▼ to reorder, add, and remove (removing asks to confirm). A "PLACEHOLDER" tag stays on each section until its % is changed.
- Shows "Sections add up to 9.5% · Core target 9.5%". If they differ it shows a visible note, for example "Sections total 10.0%, which is 0.5 points above the core target", but still allows it.
- "Restore defaults" (asks to confirm).
- Every field is checked as it's typed (no negatives, and the split must total 100%), with the message in the active language.

---

## 6. English and Spanish

- `en.ts` is a plain object of keys → strings, with placeholders like `{count}`. `es.ts` is declared as `const es: Messages = {...}`, where `Messages` is derived from `en`. A missing or misspelled Spanish key is a **type error**, so `npm run build` fails.
- Numbers, money and dates use `Intl` with `en-US` / **`es-US`**. Using `es-US` (not `es-ES`) keeps money as `$26.00` with the US decimal point, which is what the kitchen sees on every receipt.
- The language choice is saved on the device (in `localStorage`, so the page opens in the right language with no flicker).
- The top of `es.ts` will say: *needs review by a native speaker on the team.*
- Section names come from the settings in both languages, not from the translation files.

---

## 7. Build order (with a git commit after each stage)

0. `git init`, `.gitignore` (`node_modules`, `dist`, **`samples/real/`**), the Vite scaffold, `PROGRESS.md`.
1. **calc + forecast, with tests:** the worked example, rounding and totals, block splits, forecast with 0, 1 and N weeks plus overrides, and the meter at green, yellow and red boundaries.
2. **storage:** the Storage interface, IndexedDB, backup and restore, and the Backup → Restore round-trip test.
3. **screens:** Plan, Sales history and Settings, wired to calc and storage, plus the print view.
4. **import:** the draft module, stand-in CSV and xlsx samples, and the parser tests (good files and bad rows).
5. **i18n polish:** full Spanish pass, checking every screen at 375 px in both languages, and the README note.
6. **Done check:** `npm test`, `npm run typecheck` and `npm run build`. Then I walk through the main flow in Chrome myself (import → forecast → edit cells → add training until red → Spanish → save, reload, reopen) and write `CLAUDE.md` and the final report.

`PROGRESS.md` is updated at each stage.

---

## 8. Things I want to flag (please read)

1. **AM/PM split for Prep (and maybe Dumplings).** The brief splits *every* section's hours by the day's *sales* pattern (40/60 by default). But prep work happens before the rush, so sales timing probably puts too much Prep into PM. Version 1 does what the brief says, one split per day. I'll design it so a per-section split can be added later without a rewrite. **Answered (Evan, 2026-12-20):** leave it to manual edits in version 1. Noted in `PROGRESS.md` as a possible later feature.
2. **The worked example vs. rounding.** $50,000 → 182.69 core hours is the *budget*. The *grid* rounds every cell to 0.25 h, so the grid's total will land close to that but not exactly on it, typically within a few quarter-hours. The test checks the budget numbers exactly and checks that the grid always adds up. Also, the cushion is computed from dollars ($3,300 ÷ 26 = 126.92). Subtracting the two rounded figures (309.62 − 182.69) gives 126.93, so a one-cent difference may appear if someone does that subtraction by hand.
3. **"3:59 PM" cutoff.** Toast hourly data comes in whole hours, so the cutoff setting is a whole hour (4:00 PM → hour 16). It can't be 3:30.
4. **Which day does the kitchen's week start?** I'll let him pick any start date, and default to the next **Monday**. **Answered:** Monday is fine.
5. **One saved plan per week.** Saving again overwrites that week's plan, after a confirmation. **Answered:** yes.
6. **Hourly rate is one number for all sections**, as the brief says. If sections end up with different rates, that's a small later change, and I'll note it in `PROGRESS.md`.
7. **Closed days / holidays.** A forecast of $0 gives 0 suggested hours, which is fine. Holidays will forecast poorly until "smarter forecasting" exists. The manager can override the day.
8. **SheetJS install from their server.** This is the one-time download described in section 1. Okay?

Once you say go, I'll proceed through stages 0–6 without stopping, and report at each milestone.

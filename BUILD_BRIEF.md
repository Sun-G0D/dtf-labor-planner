# Build brief: Back-of-house labor planner (version 1)

You're building a small web app for the back-of-house (kitchen) managers at one Din Tai Fung restaurant. I'm Evan. I work front of house there and I'm building this with the kitchen manager. I'm not a professional developer, so explain decisions in plain language and tell me exactly what to run when you need me to do something.

## Why this exists

Right now the kitchen manager plans labor in Excel. He types a week of sales into a sheet. The sheet turns that into a labor budget, and then he guesses hours for each kitchen section by trial and error until the total fits. Newer managers find the spreadsheet hard to use, and the guessing is the painful part.

The app turns that around. It suggests a full plan, and the manager only adjusts it:

1. It forecasts each day's sales from past sales. The manager can override any day.
2. It suggests hours for each section, for each day, split into AM and PM.
3. The manager adjusts the numbers, adds training and extra shifts, and watches a meter that shows how close the week is to the budget limit.

It must be easy for a non-technical manager to use on a phone or the office computer, in English or Spanish.

## The numbers

Every number below goes on a Settings page where the manager can change it. Nothing is hard-coded in the logic.

- **Hourly rate:** $26.00 for all sections, for now.
- **Core target:** 9.5% of sales. This is the regular schedule he always plans.
- **Ceiling:** 16.1% of sales. This is the hard limit for all back-of-house labor, including training and extra shifts. The gap between 9.5% and 16.1% is his cushion for training and extras.
- **Sections and their share of sales.** These are placeholders, so label them clearly in the UI and in the code until the manager replaces them:

  | Section | Placeholder % of sales |
  |---|---|
  | Wok | 2.0 |
  | Dumplings | 4.5 |
  | Prep | 1.2 |
  | Boba | 0.5 |
  | Restrooms & dishwashing | 1.3 |

  The placeholders add up to 9.5%. Settings should show the sum next to the core target and flag any difference, but still allow it. The manager may intentionally plan above or below 9.5%. He must be able to add, rename (in both languages), reorder, and remove sections.
- **Sales:** total sales, dine-in plus to-go. We don't yet know which Toast figure (net or gross) matches his spreadsheet. Name the field `sales`, and leave a comment where it's read in so we can confirm the figure later.

Worked example for one week. Use it as a test:

- Forecast: $50,000.
- Core target: $4,750, which is 182.69 hours at $26.
- Ceiling: $8,050, which is 309.62 hours.
- Cushion: 126.92 hours.

### Core calculation

For each day and section:

`hours = day's forecast sales × section % ÷ hourly rate`

Round to the nearest 0.25 hour (an editable setting). Compute all totals from the rounded values so the screen always adds up.

### Splitting the day

Model the day as a list of **time blocks**, not as hard-coded AM and PM fields. Version 1 has two blocks by default: AM (opening to 3:59 PM) and PM (4:00 PM to close). The cutoff is a setting. Later versions will use hourly blocks to schedule around peaks and breaks. Using a list now means that change won't require a rewrite.

Each day's hours are divided across the blocks by a percentage:

- If there's hourly sales history, suggest each block's share of that weekday's sales, averaged over the same recent weeks used for the forecast.
- Otherwise, use a default from Settings: 40% AM and 60% PM.
- The manager can edit the split for any day.

### Training and extra shifts

This is a separate list of entries. Each entry has a day, hours, a type (training or extra shift), an optional section, and an optional note. These hours count toward the ceiling but not toward the core.

### The meter

Keep the meter visible while the manager edits. Recalculate it live on every change. It shows:

- Core labor as a % of the week's sales, next to the 9.5% target.
- Total labor (core plus training and extras) as a % of sales, against the 16.1% ceiling.
- Hours left before the ceiling.
- A status color:
  - Green: comfortably under the ceiling.
  - Yellow: within a warning margin of the ceiling. The margin is a setting, default 1.0 percentage point.
  - Red: over the ceiling.

Evaluate the ceiling over the whole week, because that's how he budgets. Show each day's percentages too, for information only.

Color can't be the only signal. Show the numbers and a word for the status ("OK", "Close", "Over"), because some people can't tell the colors apart.

### Forecasting

The forecast for a day is the average actual sales for that same weekday over the last N weeks of stored history. The default for N is 4, and it's a setting.

- Show what each forecast is based on, for example "avg of 3 Saturdays".
- If there's no history, the manager types the day's sales in.
- Overridden days are visibly marked.

Put forecasting behind one function with a small interface, roughly `forecastDay(history, date, settings) → { sales, basis }`. Later we'll swap in smarter models (seasons, holidays, trends) without touching the UI.

When a week plan is saved, store the forecast values with it. Later we'll compare forecasts to actual sales to show the manager how much to trust them.

## Sales data and the Toast import

The manager can export daily sales from Toast as an Excel workbook with several sheets. It includes sales by hour and covers dine-in and to-go. **We don't have a sample export yet.** Do not guess at Toast's layout. Guessing wrong is how this kind of import breaks quietly.

Instead:

- Define our own normalized record: `{ date: "YYYY-MM-DD", hour: 0–23, sales: number, orderType?: string }`. The rest of the app uses only this record.
- Put all file reading and parsing in one module, `src/import/`. For now, that module reads a **stand-in CSV** with the columns `date,hour,sales,order_type`, plus an .xlsx version with the same columns. Use a maintained library for .xlsx, and check its current install instructions rather than assuming them.
- Label the import "draft" in code comments and in a README note. When the real export arrives, only this module should change.
- Add a few small sample stand-in files under `samples/stand-in/` so the import can be tested.
- Add `samples/real/` to `.gitignore`. Real sales data must never be committed.
- Re-importing a date replaces that date's records. Tell the user which dates were replaced.
- Also let the manager type actual daily totals by hand on the Sales History page. The forecast can use daily totals even when hourly data is missing. Only the AM/PM suggestion needs hourly data.

## Storage and hosting

Version 1 has no server, no login, and no Toast API connection. Everything runs in the browser.

- Save the following in the browser's IndexedDB:
  - sales history
  - import records (file name, date range, when it was imported)
  - saved week plans
  - settings
- Keep all storage behind one interface (for example `src/storage/`) so a shared backend can replace it later.
- Add **Backup** (download all data as a JSON file) and **Restore** (load that file) on the Sales History page. Data lives in one browser on one device, so this is how it moves between devices and survives a cleared browser. Say that in plain words on the page.

Sales figures are the restaurant's business data. Keeping them on the device is deliberate, because then hosting the app never sends sales data anywhere. Don't add analytics, telemetry, or third-party calls that would change that.

## Screens

Use three screens with a persistent header that holds the EN/ES toggle.

1. **Plan a week** (main screen).
   - Pick a week start date.
   - See and edit each day's forecast.
   - See the suggested hours in a section × day grid, split by block. The manager can edit any cell.
   - Add training and extras.
   - The meter stays in view.
   - Include a "reset to suggested" action for one cell, one day, and the whole week.
   - Editing a cell never silently changes other cells. Predictable beats clever.
   - Save the plan, and reopen saved plans.
   - Include a clean print view so the plan can be printed or saved as a PDF.
2. **Sales history.** Import files, enter daily totals by hand, see which dates are stored, and use Backup/Restore.
3. **Settings.** Everything listed under "The numbers," plus the block cutoff, the default split, rounding, N weeks, and the warning margin. Include "restore defaults."

The design should be phone-first, with large tap targets, and should work at 375px wide. Plain, calm, and readable beats decorative.

## English and Spanish

- Every piece of UI text comes from translation files, for example `src/i18n/en.ts` and `es.ts`. No UI text is written directly into components.
- Type the keys so a missing Spanish string fails the type check. That's a check the build enforces instead of something we have to remember.
- Format numbers, currency, and dates with `Intl` for the active language.
- Remember the language choice on the device.
- Write natural, everyday kitchen Spanish. Mark the Spanish file as needing review by a native speaker on the team. Section names are editable in both languages.

## Tech choices

Unless you find a concrete reason otherwise, use:

- Vite, React, and TypeScript
- Vitest for tests
- a small IndexedDB helper library, or none

Keep dependencies few. Before adding a library, check that it's maintained, and prefer the platform when it's enough. Keep calculations in pure functions under `src/calc/` with no UI or storage code, so they're easy to test.

## How to work

- Start by writing `PLAN.md`: the modules, the data model, the screens, and the build order. Show it to me and wait for my okay before writing app code. This is the one point where I want you to stop and ask. After that, keep going on your own and report at milestones.
- Build in stages:
  1. calc and forecast, with tests
  2. storage
  3. screens
  4. import
  5. i18n polish

  Commit to local git after each stage with a clear message. Keep `PROGRESS.md` updated with what's done, what's next, and any open questions, so a fresh session can pick up where this one stopped.
- If something in this brief is contradictory or seems wrong (for example, a placeholder that produces nonsense), tell me rather than quietly working around it.
- **Fixing failing tests:** fix the code, not the expectation. A test changes only if the expectation itself is wrong, and then you tell me why.
- **Ask me first before you:**
  - install anything globally
  - push to any remote
  - deploy
  - delete files you didn't create
  - add any network call

  Normal local project commands like `npm install`, `npm test`, and `npm run dev` are fine.

## Out of scope for version 1

Don't build these. The design above already leaves room for them:

- logins
- a live Toast connection
- a backend or shared database
- hourly peak scheduling and break planning
- assigning named employees to shifts
- smarter forecasting

If one starts to feel necessary, note it in `PROGRESS.md` instead.

## Definition of done

- `npm test`, the type check, and `npm run build` all pass.
- The tests cover:
  - the worked example above
  - rounding and totals adding up
  - per-day block splits
  - forecast averaging with 0, 1, and N weeks of history, plus manual overrides
  - meter status at green, yellow, and red boundaries
  - the stand-in CSV and xlsx import
  - Backup → Restore giving back identical data
- Run the app (`npm run dev`) and walk through the main flow yourself:
  1. import a stand-in file
  2. see the forecast
  3. edit cells
  4. add training until the meter turns red
  5. switch to Spanish
  6. save, reload, and reopen the plan

  If you can't view the app in a browser, give me a short checklist to click through instead, and say clearly that you didn't see it yourself.
- Before finishing, write a short `CLAUDE.md` with the run/test commands and the few conventions a future session needs: where calc, import, storage, and i18n live, and that real sales data stays out of git.

## Final report

When you're done, tell me in plain language:

- what was built
- the exact commands you ran to verify it, and their results
- what you checked by hand, and what you didn't
- what's still a placeholder (the section percentages, the Spanish review, the Toast import)
- what to do when the real Toast export arrives

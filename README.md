# Kitchen Labor Planner (back of house)

A small web app for planning weekly kitchen labor at one restaurant. It forecasts
each day's sales from past sales, suggests hours per section for each day, and
shows a live meter against the labor budget. English and Spanish.

Everything runs in the browser. There is no server, no login, and no analytics.
Sales data is stored only in the browser on the device where it's entered
(IndexedDB). Use **Sales history → Backup / Restore** to move it between devices.

## Commands

```
npm install        # once, after cloning
npm run dev        # run locally at http://localhost:5173
npm test           # unit tests
npm run typecheck  # TypeScript check (includes "Spanish has every key")
npm run build      # production build into dist/
npm run samples    # regenerate the fake stand-in files in samples/stand-in/
```

## Where things live

| Folder | What |
|---|---|
| `src/calc/` | All the math, as pure functions with tests. Forecast is `forecastDay` in `forecast.ts`. |
| `src/storage/` | The only code that touches IndexedDB, behind the `AppStorage` interface. Backup/restore. |
| `src/import/` | **Draft** file import. The only code that knows file layouts. |
| `src/i18n/` | `en.ts` and `es.ts`. All UI text. |
| `src/ui/` | React screens. |
| `src/ui/tutorial/` | The step-by-step tutorial ("Tutorial" button). Steps in `steps.ts`, text in the language files. |
| `src/defaults.ts` | Default settings, including the **placeholder** section percentages. |

## ⚠ The import is a DRAFT, and switched off

Since 2026-12-28 managers type daily totals; the import screens and their tutorial steps are
hidden. To show them again, set `SALES_IMPORT_ENABLED` to `true` in `src/features.ts`.

We don't have a sample Toast export yet, so the import reads a **stand-in** format
instead of guessing Toast's layout:

```
date,hour,sales,order_type
2026-12-14,11,1200.50,Dine In
```

as CSV or .xlsx (first sheet that has those headers). The fake files in
`samples/stand-in/` are for testing only.

**When the real Toast export arrives:**

1. Put it in `samples/real/` (that folder is git-ignored; real sales data must never be committed).
2. Look at which sheet has sales by hour, and which columns hold date, hour, sales, and dine-in/to-go.
3. Confirm with the kitchen manager whether **net or gross** sales matches his spreadsheet
   (see the NOTE in `src/import/standIn.ts`).
4. Change only `src/import/`: add a reader that turns that sheet into
   `{ date, hour, sales, orderType? }` records. Nothing else in the app needs to change.
5. Add a small, made-up test file in the same layout under `samples/` and a test for it.
6. Turn on `SALES_IMPORT_ENABLED`, and check the import texts and the tutorial's practice file.

## Placeholders to replace

- Section percentages (Wok 1.2, Noodles 0.8, Dumplings 4.5, Prep 1.2, Boba 0.5, Dishwashing 1.0, Bathrooms 0.3).
  The manager can change them on the Settings page; each shows a "PLACEHOLDER" tag until changed.
- Spanish text (`src/i18n/es.ts`) needs review by a native speaker on the team.
- The import format (above).

## Hosting

Live site: https://sun-g0d.github.io/dtf-labor-planner/

Every push to `main` runs the tests and, if they pass, rebuilds and publishes the site
(`.github/workflows/deploy.yml`). Hosting never receives sales data: it stays in each browser.

**Each device has its own data.** A new phone or computer opens the app empty. To move data:
Sales history → Download backup on the old device, then Restore from a backup file on the new one.

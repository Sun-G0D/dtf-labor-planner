import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DailySales, HourlyDay, ImportRecord, Settings, WeekPlan } from '../model';
import type { AppStorage } from '../storage';
import { toDailyHistory, toHourlyHistory } from '../calc/history';
import type { DailyHistory } from '../calc/forecast';
import type { HourlyHistory } from '../calc/split';

/** Everything loaded from storage that the screens need, plus ways to reload it. */
interface AppDataValue {
  storage: AppStorage;
  /** True inside the tutorial, where all data is made up. */
  practice: boolean;
  settings: Settings;
  saveSettings(s: Settings): Promise<void>;
  daily: DailySales[];
  hourly: HourlyDay[];
  imports: ImportRecord[];
  plans: WeekPlan[];
  dailyHistory: DailyHistory;
  hourlyHistory: HourlyHistory;
  reloadSales(): Promise<void>;
  reloadPlans(): Promise<void>;
  reloadAll(): Promise<void>;
}

const Ctx = createContext<AppDataValue | null>(null);

interface Loaded {
  settings: Settings;
  daily: DailySales[];
  hourly: HourlyDay[];
  imports: ImportRecord[];
  plans: WeekPlan[];
}

async function loadAll(storage: AppStorage): Promise<Loaded> {
  const [settings, daily, hourly, imports, plans] = await Promise.all([
    storage.getSettings(),
    storage.getDailySales(),
    storage.getHourlySales(),
    storage.listImports(),
    storage.listPlans(),
  ]);
  return { settings, daily, hourly, imports, plans };
}

export function AppDataProvider({
  storage,
  practice = false,
  fallback,
  children,
}: {
  storage: AppStorage;
  practice?: boolean;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    loadAll(storage).then(setData);
  }, [storage]);

  const reloadAll = useCallback(async () => setData(await loadAll(storage)), [storage]);
  const reloadSales = useCallback(async () => {
    const [daily, hourly, imports] = await Promise.all([
      storage.getDailySales(),
      storage.getHourlySales(),
      storage.listImports(),
    ]);
    setData((d) => (d ? { ...d, daily, hourly, imports } : d));
  }, [storage]);
  const reloadPlans = useCallback(async () => {
    const plans = await storage.listPlans();
    setData((d) => (d ? { ...d, plans } : d));
  }, [storage]);
  const saveSettings = useCallback(
    async (settings: Settings) => {
      await storage.saveSettings(settings);
      setData((d) => (d ? { ...d, settings } : d));
    },
    [storage],
  );

  const dailyHistory = useMemo(() => toDailyHistory(data?.daily ?? []), [data?.daily]);
  const hourlyHistory = useMemo(() => toHourlyHistory(data?.hourly ?? []), [data?.hourly]);

  if (!data) return <>{fallback}</>;
  return (
    <Ctx.Provider
      value={{
        storage,
        practice,
        ...data,
        saveSettings,
        dailyHistory,
        hourlyHistory,
        reloadSales,
        reloadPlans,
        reloadAll,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppData(): AppDataValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used inside AppDataProvider');
  return v;
}

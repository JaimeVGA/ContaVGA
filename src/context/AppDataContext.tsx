import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ContaRepository } from '../db/repository';
import { openContaDatabase } from '../db/sqliteAdapter';
import type { AppSettings } from '../types/models';
import { ThemeProvider } from '../theme/themes';

export interface RolloverNotice {
  closedCount: number;
  totalRolledOver: number;
}

interface AppDataContextValue {
  ready: boolean;
  error: string | null;
  repo: ContaRepository | null;
  refreshKey: number;
  refresh: () => void;
  rolloverNotice: RolloverNotice | null;
  dismissRolloverNotice: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [repo, setRepo] = useState<ContaRepository | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [initialSettings, setInitialSettings] = useState<AppSettings>({
    themeMode: 'system',
    accentKey: 'emerald',
  });
  const [rolloverNotice, setRolloverNotice] = useState<RolloverNotice | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const db = await openContaDatabase();
        const repository = new ContaRepository(db);
        await repository.initialize();
        const rollover = await repository.closeElapsedWeeks(new Date());
        const settings = await repository.getSettings();

        if (!active) return;

        setRepo(repository);
        setInitialSettings(settings);
        if (rollover.closedCount > 0 && rollover.totalRolledOver > 0) {
          setRolloverNotice(rollover);
        }
        setReady(true);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la base de datos local.'
        );
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const dismissRolloverNotice = useCallback(() => {
    setRolloverNotice(null);
  }, []);

  const handlePersistTheme = useCallback(
    (partial: Partial<AppSettings>) => {
      if (!repo) return;
      repo.updateSettings(partial).catch(() => {
        // Ignore transient write errors during unmount
      });
    },
    [repo]
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      ready,
      error,
      repo,
      refreshKey,
      refresh,
      rolloverNotice,
      dismissRolloverNotice,
    }),
    [ready, error, repo, refreshKey, refresh, rolloverNotice, dismissRolloverNotice]
  );

  return (
    <AppDataContext.Provider value={value}>
      <ThemeProvider
        initialMode={initialSettings.themeMode}
        initialAccent={initialSettings.accentKey}
        onPersist={handlePersistTheme}
      >
        {children}
      </ThemeProvider>
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData debe usarse dentro de AppDataProvider.');
  }
  return ctx;
}

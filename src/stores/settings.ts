import { create } from 'zustand';
import { getAllSettings, setSetting } from '@db/repositories/settings';

export type WatchlistSort = 'signal' | 'today' | 'name';
export type WatchlistSignalFilter = 'all' | 'buy' | 'hold' | 'sell';
export type WatchlistClassFilter = 'all' | 'BIST' | 'NASDAQ' | 'CRYPTO' | 'METAL';
export type WatchlistDensity = 'comfortable' | 'compact';

export type WatchlistPrefs = {
  sort: WatchlistSort;
  signalFilter: WatchlistSignalFilter;
  classFilter: WatchlistClassFilter;
  density: WatchlistDensity;
  pinned: string[];
};

const DEFAULT_WATCHLIST_PREFS: WatchlistPrefs = {
  sort: 'signal',
  signalFilter: 'all',
  classFilter: 'all',
  density: 'comfortable',
  pinned: [],
};

function parseWatchlistPrefs(raw: string | undefined): WatchlistPrefs {
  if (!raw) return DEFAULT_WATCHLIST_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<WatchlistPrefs>;
    return {
      sort: parsed.sort ?? DEFAULT_WATCHLIST_PREFS.sort,
      signalFilter: parsed.signalFilter ?? DEFAULT_WATCHLIST_PREFS.signalFilter,
      classFilter: parsed.classFilter ?? DEFAULT_WATCHLIST_PREFS.classFilter,
      density: parsed.density ?? DEFAULT_WATCHLIST_PREFS.density,
      pinned: Array.isArray(parsed.pinned) ? parsed.pinned.filter(x => typeof x === 'string') : [],
    };
  } catch {
    return DEFAULT_WATCHLIST_PREFS;
  }
}

type SettingsState = {
  verbose: boolean;
  baseCurrency: string;
  onboardingCompleted: boolean;
  watchlistPrefs: WatchlistPrefs;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setVerbose: (v: boolean) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  setWatchlistPrefs: (patch: Partial<WatchlistPrefs>) => Promise<void>;
  togglePin: (assetId: string) => Promise<void>;
};

export const useSettings = create<SettingsState>((set, get) => ({
  verbose: true,
  baseCurrency: 'TRY',
  onboardingCompleted: false,
  watchlistPrefs: DEFAULT_WATCHLIST_PREFS,
  hydrated: false,

  hydrate: async () => {
    const all = await getAllSettings();
    set({
      verbose: all.verbose !== 'false',
      baseCurrency: all.base_currency ?? 'TRY',
      onboardingCompleted: all.onboarding_completed === 'true',
      watchlistPrefs: parseWatchlistPrefs(all.watchlist_prefs),
      hydrated: true,
    });
  },

  setVerbose: async (v) => {
    await setSetting('verbose', v ? 'true' : 'false');
    set({ verbose: v });
  },

  completeOnboarding: async () => {
    await setSetting('onboarding_completed', 'true');
    set({ onboardingCompleted: true });
  },

  setWatchlistPrefs: async (patch) => {
    const next = { ...get().watchlistPrefs, ...patch };
    set({ watchlistPrefs: next });
    await setSetting('watchlist_prefs', JSON.stringify(next));
  },

  togglePin: async (assetId) => {
    const current = get().watchlistPrefs;
    const pinned = current.pinned.includes(assetId)
      ? current.pinned.filter(id => id !== assetId)
      : [...current.pinned, assetId];
    const next = { ...current, pinned };
    set({ watchlistPrefs: next });
    await setSetting('watchlist_prefs', JSON.stringify(next));
  },
}));

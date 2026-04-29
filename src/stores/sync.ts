import { create } from 'zustand';
import { runSync, type SyncResult } from '@services/sync';
import { latestPriceMap, previousPriceMap, closesByAsset } from '@db/repositories/prices';
import { getSetting } from '@db/repositories/settings';
import type { PricePoint } from '@db/repositories/prices';
import { usePortfolio } from './portfolio';
import { computeIndicators } from '@services/indicators';
import { computeSignal } from '@services/signal';

const ONE_HOUR = 60 * 60;
// Minimum |Δ score| to qualify as a "strongest mover". 15 lines up with the
// gap between adjacent recommendation buckets (HOLD↔BUY, BUY↔STRONG_BUY) so
// a mover is, by construction, an asset whose verdict has shifted noticeably.
const MOVER_THRESHOLD = 15;

export type StrongestMover = {
  assetId: string;
  prevScore: number;
  newScore: number;
};

function scoreCloses(closes: Record<string, number[]>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, series] of Object.entries(closes)) {
    if (!series || series.length === 0) continue;
    const indicators = computeIndicators(series);
    out[id] = computeSignal(indicators).score;
  }
  return out;
}

function pickStrongestMover(
  prev: Record<string, number>,
  next: Record<string, number>,
): StrongestMover | null {
  let best: StrongestMover | null = null;
  let bestAbs = MOVER_THRESHOLD - 1;
  for (const [id, newScore] of Object.entries(next)) {
    const prevScore = prev[id];
    if (prevScore == null) continue;
    const delta = Math.abs(newScore - prevScore);
    if (delta > bestAbs) {
      bestAbs = delta;
      best = { assetId: id, prevScore, newScore };
    }
  }
  return best;
}

type SyncState = {
  // Last successful sync, unix seconds. 0 when never synced.
  lastSyncAt: number;
  // True while a sync is in flight.
  syncing: boolean;
  // Last error message; cleared on next successful sync.
  error: string | null;

  // Cached latest + previous price maps. Refreshed on every successful
  // sync and on hydrate(). Used by the watchlist to show today's delta.
  prices: Record<string, PricePoint>;
  prevPrices: Record<string, PricePoint>;
  // Full daily close history per asset (oldest first). Feeds the indicator
  // engine — kept in memory because the indicator math runs on every render.
  closes: Record<string, number[]>;

  hydrated: boolean;

  // Per-asset signal score from the most recent successful sync. Compared
  // against the freshly-computed scores after each new sync to surface the
  // strongest mover.
  lastSignalScores: Record<string, number>;
  // Asset whose signal score moved most since the previous sync (≥15 pts).
  // Cleared on dismiss or when the next sync surfaces a different mover.
  strongestMover: StrongestMover | null;

  hydrate: () => Promise<void>;
  refresh: () => Promise<SyncResult | null>;
  // Trigger a sync only if we haven't synced in the last hour.
  refreshIfStale: () => Promise<SyncResult | null>;
  dismissMover: () => void;
};

async function loadMaps() {
  const [prices, prevPrices, closes] = await Promise.all([
    latestPriceMap(),
    previousPriceMap(),
    closesByAsset(),
  ]);
  return { prices, prevPrices, closes };
}

export const useSync = create<SyncState>((set, get) => ({
  lastSyncAt: 0,
  syncing: false,
  error: null,
  prices: {},
  prevPrices: {},
  closes: {},
  hydrated: false,
  lastSignalScores: {},
  strongestMover: null,

  hydrate: async () => {
    const lastRaw = await getSetting('last_price_sync');
    const last = lastRaw ? Number(lastRaw) : 0;
    const maps = await loadMaps();
    // Seed the score baseline on hydrate so the very next sync can find a
    // mover. Without this, the first sync after launch would always have a
    // blank baseline and surface nothing.
    const lastSignalScores = scoreCloses(maps.closes);
    set({ lastSyncAt: last, ...maps, lastSignalScores, hydrated: true });
  },

  refresh: async () => {
    if (get().syncing) return null;
    const prevScores = get().lastSignalScores;
    set({ syncing: true, error: null });
    try {
      const result = await runSync();
      const maps = await loadMaps();
      // Reload portfolio so any newly created assets propagate.
      await usePortfolio.getState().load();
      const nextScores = scoreCloses(maps.closes);
      const mover = pickStrongestMover(prevScores, nextScores);
      set({
        syncing: false,
        lastSyncAt: result.ts,
        ...maps,
        lastSignalScores: nextScores,
        // Only overwrite the visible mover if this sync produced a new one;
        // otherwise leave any existing un-dismissed banner in place.
        strongestMover: mover ?? get().strongestMover,
      });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ syncing: false, error: message });
      return null;
    }
  },

  refreshIfStale: async () => {
    const { lastSyncAt, syncing } = get();
    if (syncing) return null;
    const now = Math.floor(Date.now() / 1000);
    if (lastSyncAt > 0 && now - lastSyncAt < ONE_HOUR) return null;
    return get().refresh();
  },

  dismissMover: () => set({ strongestMover: null }),
}));

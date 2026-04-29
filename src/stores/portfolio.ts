import { create } from 'zustand';
import {
  listAssets,
  upsertAsset,
  type Asset,
} from '@db/repositories/assets';
import { getDb } from '@db/client';

// Watchlist store. The list of assets *is* the watchlist — adding an asset
// means following it. Indicators and the BUY/HOLD/SELL signal are derived
// in the UI from price history; nothing about them is persisted here.

type PortfolioState = {
  assets: Asset[];
  assetsById: Record<string, Asset>;
  loaded: boolean;
  // Asset ids the user has tentatively unwatched. The UI hides these rows
  // immediately, but the DB delete is deferred so an "Undo" toast can
  // restore them without a re-fetch.
  pendingUnwatch: Record<string, true>;

  load: () => Promise<void>;
  registerAsset: (input: Omit<Asset, 'created_at'>) => Promise<Asset>;
  unwatch: (id: string) => Promise<void>;
  softUnwatch: (id: string) => void;
  cancelUnwatch: (id: string) => void;
};

// Tracked outside the store because timer ids are not React state.
const unwatchTimers = new Map<string, ReturnType<typeof setTimeout>>();
const SOFT_UNWATCH_DELAY_MS = 4500;

async function hardUnwatch(id: string) {
  const db = await getDb();
  await db.runAsync(`DELETE FROM prices WHERE asset_id = ?`, id);
  await db.runAsync(`DELETE FROM assets WHERE id = ?`, id);
}

export const usePortfolio = create<PortfolioState>((set, get) => ({
  assets: [],
  assetsById: {},
  loaded: false,
  pendingUnwatch: {},

  load: async () => {
    const assets = await listAssets();
    const byId: Record<string, Asset> = {};
    for (const a of assets) byId[a.id] = a;
    set({ assets, assetsById: byId, loaded: true });
  },

  registerAsset: async (input) => {
    const asset = await upsertAsset(input);
    await get().load();
    return asset;
  },

  unwatch: async (id) => {
    const timer = unwatchTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      unwatchTimers.delete(id);
    }
    await hardUnwatch(id);
    set(s => {
      const pending = { ...s.pendingUnwatch };
      delete pending[id];
      return { pendingUnwatch: pending };
    });
    await get().load();
  },

  softUnwatch: (id) => {
    set(s => ({ pendingUnwatch: { ...s.pendingUnwatch, [id]: true } }));
    const timer = setTimeout(() => {
      unwatchTimers.delete(id);
      hardUnwatch(id)
        .then(() => get().load())
        .then(() => {
          set(s => {
            const pending = { ...s.pendingUnwatch };
            delete pending[id];
            return { pendingUnwatch: pending };
          });
        })
        .catch(() => {
          // If the delete fails (rare), surface the row again so the user
          // can retry — better than silently losing the asset.
          set(s => {
            const pending = { ...s.pendingUnwatch };
            delete pending[id];
            return { pendingUnwatch: pending };
          });
        });
    }, SOFT_UNWATCH_DELAY_MS);
    unwatchTimers.set(id, timer);
  },

  cancelUnwatch: (id) => {
    const timer = unwatchTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      unwatchTimers.delete(id);
    }
    set(s => {
      const pending = { ...s.pendingUnwatch };
      delete pending[id];
      return { pendingUnwatch: pending };
    });
  },
}));

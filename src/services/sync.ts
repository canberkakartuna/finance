import { listAssets, type Asset } from '@db/repositories/assets';
import { upsertPrice } from '@db/repositories/prices';
import { setSetting } from '@db/repositories/settings';
import { yahooPriceProvider } from './pricing/yahoo';
import { nowSeconds } from '@utils/dates';

// All asset classes we support are price-fetched through Yahoo. (FX cash is
// no longer a supported class — the watchlist tracks tradable assets, not
// currency exposure.)
export type SyncResult = {
  ts: number;
  pricesUpdated: number;
  assetErrors: { asset_id: string; message: string }[];
};

// We pull a year of daily history so the indicator engine can compute the
// 52-week range, 200-day moving averages, etc. Yahoo's `1y` range maps to
// ~250 daily points which is plenty for SMA50 + 52-week range.
const HISTORY_RANGE_DAYS = 365;

export async function runSync(): Promise<SyncResult> {
  const ts = nowSeconds();
  const assets = await listAssets();

  const result: SyncResult = {
    ts,
    pricesUpdated: 0,
    assetErrors: [],
  };

  await Promise.all(
    assets.map(async (asset: Asset) => {
      try {
        const [spot, history] = await Promise.all([
          yahooPriceProvider.fetchSpot(asset),
          yahooPriceProvider.fetchHistory(asset, { rangeDays: HISTORY_RANGE_DAYS }).catch(() => []),
        ]);
        if (spot) {
          await upsertPrice({
            asset_id: spot.asset_id,
            ts: spot.ts,
            price_minor: spot.price_minor,
          });
          result.pricesUpdated += 1;
        }
        for (const h of history) {
          await upsertPrice({ asset_id: h.asset_id, ts: h.ts, price_minor: h.price_minor });
        }
      } catch (err) {
        result.assetErrors.push({
          asset_id: asset.id,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    })
  );

  await setSetting('last_price_sync', String(ts));
  return result;
}

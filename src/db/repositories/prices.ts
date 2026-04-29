import { getDb } from '../client';
import { dayStartSeconds } from '@utils/dates';

export type PricePoint = {
  asset_id: string;
  ts: number;
  price_minor: number;
};

export async function latestPrice(assetId: string): Promise<PricePoint | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<PricePoint>(
    `SELECT * FROM prices WHERE asset_id = ? ORDER BY ts DESC LIMIT 1`,
    assetId
  );
  return row ?? null;
}

export async function priceHistory(assetId: string, sinceTs?: number): Promise<PricePoint[]> {
  const db = await getDb();
  if (sinceTs !== undefined) {
    return db.getAllAsync<PricePoint>(
      `SELECT * FROM prices WHERE asset_id = ? AND ts >= ? ORDER BY ts ASC`,
      assetId,
      sinceTs
    );
  }
  return db.getAllAsync<PricePoint>(
    `SELECT * FROM prices WHERE asset_id = ? ORDER BY ts ASC`,
    assetId
  );
}

export async function upsertPrice(point: PricePoint): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO prices (asset_id, ts, price_minor) VALUES (?, ?, ?)
     ON CONFLICT(asset_id, ts) DO UPDATE SET price_minor = excluded.price_minor`,
    point.asset_id,
    dayStartSeconds(new Date(point.ts * 1000)),
    point.price_minor
  );
}

// Latest price per asset, returned as a map for O(1) lookup by id.
export async function latestPriceMap(): Promise<Record<string, PricePoint>> {
  const db = await getDb();
  const rows = await db.getAllAsync<PricePoint>(
    `SELECT p.asset_id, p.ts, p.price_minor
       FROM prices p
       JOIN (
         SELECT asset_id, MAX(ts) AS max_ts FROM prices GROUP BY asset_id
       ) m ON p.asset_id = m.asset_id AND p.ts = m.max_ts`
  );
  const out: Record<string, PricePoint> = {};
  for (const r of rows) out[r.asset_id] = r;
  return out;
}

// Second-most-recent price per asset — used to compute today's delta.
export async function previousPriceMap(): Promise<Record<string, PricePoint>> {
  const db = await getDb();
  const rows = await db.getAllAsync<PricePoint>(
    `SELECT asset_id, ts, price_minor FROM (
       SELECT asset_id, ts, price_minor,
         ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY ts DESC) AS rn
         FROM prices
     ) WHERE rn = 2`
  );
  const out: Record<string, PricePoint> = {};
  for (const r of rows) out[r.asset_id] = r;
  return out;
}

// Daily close history per asset, oldest first, as plain decimal numbers.
// This is the input the indicator engine takes — we materialise the full
// per-asset series in one round-trip rather than per-row to keep the
// watchlist computation snappy as the user adds more assets.
//
// Prices are stored at fixed 2-decimal precision (see services/sync.ts), so
// the conversion to decimals is just a divide by 100.
export async function closesByAsset(): Promise<Record<string, number[]>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ asset_id: string; price_minor: number }>(
    `SELECT asset_id, price_minor FROM prices ORDER BY asset_id, ts ASC`
  );
  const out: Record<string, number[]> = {};
  for (const r of rows) {
    if (!out[r.asset_id]) out[r.asset_id] = [];
    out[r.asset_id].push(r.price_minor / 100);
  }
  return out;
}

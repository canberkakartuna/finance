import { getDb } from '../client';
import { nowSeconds } from '@utils/dates';

export type AssetClass = 'BIST' | 'NASDAQ' | 'CRYPTO' | 'METAL';

export type Asset = {
  id: string;
  asset_class: AssetClass;
  symbol: string;
  name: string;
  native_currency: string;
  unit: string;
  precision: number;
  created_at: number;
};

export async function listAssets(): Promise<Asset[]> {
  const db = await getDb();
  return db.getAllAsync<Asset>(`SELECT * FROM assets ORDER BY symbol`);
}

export async function getAsset(id: string): Promise<Asset | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Asset>(`SELECT * FROM assets WHERE id = ?`, id);
  return row ?? null;
}

export async function upsertAsset(input: Omit<Asset, 'created_at'>): Promise<Asset> {
  const db = await getDb();
  const created = nowSeconds();
  await db.runAsync(
    `INSERT INTO assets (id, asset_class, symbol, name, native_currency, unit, precision, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       asset_class=excluded.asset_class,
       symbol=excluded.symbol,
       name=excluded.name,
       native_currency=excluded.native_currency,
       unit=excluded.unit,
       precision=excluded.precision`,
    input.id,
    input.asset_class,
    input.symbol,
    input.name,
    input.native_currency,
    input.unit,
    input.precision,
    created
  );
  const row = await getAsset(input.id);
  if (!row) throw new Error('upsertAsset: write failed');
  return row;
}

import type { Asset } from '@db/repositories/assets';

// A spot quote — the latest price for an asset in its native currency, plus
// previous close so today's delta can be computed without a second query.
export type PriceQuote = {
  asset_id: string;
  price_minor: number;            // minor units of asset.native_currency
  prev_close_minor: number | null;
  ts: number;                     // unix seconds, matches the source's timestamp
};

// Daily-aligned historical close. Used to back the sparkline and compute
// returns over a window. ts is day-aligned (00:00 local of that day).
export type HistoricalPoint = {
  asset_id: string;
  ts: number;
  price_minor: number;
};

export interface PriceProvider {
  id: string;
  fetchSpot(asset: Asset): Promise<PriceQuote | null>;
  fetchHistory(
    asset: Asset,
    opts: { intervalDays?: number; rangeDays?: number }
  ): Promise<HistoricalPoint[]>;
}

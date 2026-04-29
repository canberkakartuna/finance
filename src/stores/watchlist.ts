import { useMemo } from 'react';
import { usePortfolio } from './portfolio';
import { useSync } from './sync';
import { computeIndicators, type Indicator } from '@services/indicators';
import { computeSignal, type Signal } from '@services/signal';
import type { Asset } from '@db/repositories/assets';

// One row per watched asset, with the indicator engine and the buy/hold/sell
// signal already computed. The watchlist screen and the asset detail screen
// both read off this — same shape, same numbers. Pure derivation from
// `usePortfolio` (asset list) and `useSync` (price history); no I/O here.

export type WatchlistRow = {
  asset: Asset;
  closes: number[];
  latestPrice: number | null;
  prevPrice: number | null;
  todayChangePct: number | null;
  indicators: Indicator[];
  signal: Signal;
};

function buildRow(
  asset: Asset,
  closesAll: Record<string, number[]>,
  prices: Record<string, { price_minor: number } | undefined>,
  prevPrices: Record<string, { price_minor: number } | undefined>,
): WatchlistRow {
  const closes = closesAll[asset.id] ?? [];
  const indicators = computeIndicators(closes);
  const signal = computeSignal(indicators);

  const latestRaw = prices[asset.id]?.price_minor;
  const prevRaw = prevPrices[asset.id]?.price_minor;
  // If we have at least one close in history but no `prices` cache yet (rare
  // race after a fresh add), fall back to the last close so the row still
  // shows a price.
  const latestPrice = latestRaw != null ? latestRaw / 100 : closes.length ? closes[closes.length - 1] : null;
  const prevPrice = prevRaw != null ? prevRaw / 100 : closes.length > 1 ? closes[closes.length - 2] : null;
  const todayChangePct =
    latestPrice != null && prevPrice != null && prevPrice > 0
      ? (latestPrice - prevPrice) / prevPrice
      : null;

  return { asset, closes, latestPrice, prevPrice, todayChangePct, indicators, signal };
}

export function useWatchlistRows(): WatchlistRow[] {
  const assets = usePortfolio(s => s.assets);
  const pendingUnwatch = usePortfolio(s => s.pendingUnwatch);
  const closes = useSync(s => s.closes);
  const prices = useSync(s => s.prices);
  const prevPrices = useSync(s => s.prevPrices);
  return useMemo(
    () =>
      assets
        .filter(a => !pendingUnwatch[a.id])
        .map(a => buildRow(a, closes, prices, prevPrices)),
    [assets, pendingUnwatch, closes, prices, prevPrices],
  );
}

export function useWatchlistRow(assetId: string | undefined | null): WatchlistRow | null {
  const asset = usePortfolio(s => (assetId ? s.assetsById[assetId] : null));
  const closes = useSync(s => s.closes);
  const prices = useSync(s => s.prices);
  const prevPrices = useSync(s => s.prevPrices);
  return useMemo(
    () => (asset ? buildRow(asset, closes, prices, prevPrices) : null),
    [asset, closes, prices, prevPrices],
  );
}

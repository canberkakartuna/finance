import type { Asset } from '@db/repositories/assets';
import type { PriceProvider, PriceQuote, HistoricalPoint } from './types';

// Yahoo Finance unofficial chart API. No API key. Covers BIST (with .IS),
// NASDAQ, crypto (BTC-USD style), FX (USDTRY=X), and metals (GC=F / SI=F).
// User-Agent header is required to avoid sporadic 401s.

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const HOST = 'https://query1.finance.yahoo.com';

// Convert an Asset into the Yahoo Finance ticker symbol.
function yahooSymbol(asset: Asset): string | null {
  switch (asset.asset_class) {
    case 'BIST':
      return `${asset.symbol}.IS`;
    case 'NASDAQ':
      return asset.symbol;
    case 'CRYPTO':
      return `${asset.symbol}-USD`;
    case 'METAL':
      // Spot gold/silver against USD per ounce.
      if (asset.symbol === 'XAU') return 'XAUUSD=X';
      if (asset.symbol === 'XAG') return 'XAGUSD=X';
      return null;
    default:
      return null;
  }
}

type YahooMeta = {
  regularMarketPrice?: number;
  previousClose?: number;
  chartPreviousClose?: number;
  regularMarketTime?: number;
  currency?: string;
  symbol?: string;
};

type YahooChartResponse = {
  chart: {
    result?: {
      meta: YahooMeta;
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
    error?: { code: string; description: string } | null;
  };
};

async function yahooChart(symbol: string, params: Record<string, string> = {}): Promise<YahooChartResponse> {
  const qs = new URLSearchParams(params).toString();
  const url = `${HOST}/v8/finance/chart/${encodeURIComponent(symbol)}${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Yahoo ${symbol}: HTTP ${res.status}`);
  }
  const json = (await res.json()) as YahooChartResponse;
  if (json.chart.error) {
    throw new Error(`Yahoo ${symbol}: ${json.chart.error.description}`);
  }
  return json;
}

// Convert a decimal price into integer minor units. Most Yahoo prices have at
// most 4–6 decimals; we clamp to the asset's native-currency precision when
// storing. Use round-half-to-even via toFixed for determinism.
function toMinor(price: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(price * factor);
}

export const yahooPriceProvider: PriceProvider = {
  id: 'yahoo',

  async fetchSpot(asset) {
    const symbol = yahooSymbol(asset);
    if (!symbol) return null;
    const json = await yahooChart(symbol);
    const result = json.chart.result?.[0];
    if (!result) return null;

    const meta = result.meta;
    const price = meta.regularMarketPrice;
    if (price == null || !Number.isFinite(price)) return null;

    const prev = meta.chartPreviousClose ?? meta.previousClose ?? null;

    return {
      asset_id: asset.id,
      price_minor: toMinor(price, 2),
      prev_close_minor: prev != null && Number.isFinite(prev) ? toMinor(prev, 2) : null,
      ts: meta.regularMarketTime ?? Math.floor(Date.now() / 1000),
    };
  },

  async fetchHistory(asset, { rangeDays = 30 } = {}) {
    const symbol = yahooSymbol(asset);
    if (!symbol) return [];
    const range = rangeDays <= 7 ? '7d' : rangeDays <= 31 ? '1mo' : rangeDays <= 92 ? '3mo' : rangeDays <= 365 ? '1y' : '5y';
    const json = await yahooChart(symbol, { interval: '1d', range });
    const result = json.chart.result?.[0];
    if (!result?.timestamp || !result.indicators?.quote?.[0]?.close) return [];

    const ts = result.timestamp;
    const closes = result.indicators.quote[0].close ?? [];
    const out: HistoricalPoint[] = [];
    for (let i = 0; i < ts.length; i++) {
      const c = closes[i];
      if (c == null || !Number.isFinite(c)) continue;
      out.push({
        asset_id: asset.id,
        ts: ts[i],
        price_minor: toMinor(c, 2),
      });
    }
    return out;
  },
};

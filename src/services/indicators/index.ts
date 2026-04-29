// Compute the full set of indicators the watchlist screen displays. Each
// indicator takes the daily-close series and returns an `Indicator` record
// with a numeric value, formatted display string, a verdict
// (bullish | neutral | bearish), and a one-line rationale that quotes the
// actual value back at the user.
//
// The verdict thresholds mirror bot/markets/*/analyzer.py compute_signal_score
// — the same Python implementation that's been driving the user's Telegram
// alerts. Sticking to those thresholds keeps the recommendations consistent
// across the legacy bot output and the new app.

import { sma, rsi, macd, bollinger, rangePosition, volatility, trailingReturn } from './calc';
import type { Indicator, Verdict } from './types';

export type { Indicator, Verdict } from './types';

const PCT = (v: number, digits = 1) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(digits)}%`;
const NUM = (v: number, digits = 2) => v.toFixed(digits);

function lastFinite(arr: number[]): number | null {
  for (let i = arr.length - 1; i >= 0; i--) if (Number.isFinite(arr[i])) return arr[i];
  return null;
}

// Trailing slice for the indicator history strip. Defaults to the last 30
// readings — enough to show recent direction without dominating the row.
const HISTORY_LEN = 30;
function tail(arr: number[], n: number = HISTORY_LEN): number[] {
  return arr.slice(Math.max(0, arr.length - n));
}

function rsiIndicator(closes: number[]): Indicator {
  const series = rsi(closes, 14);
  const value = lastFinite(series);
  if (value == null) return notReady('rsi-14', 'RSI (14)', 'rsi', 'Need 15+ days of prices.');
  let verdict: Verdict;
  let rationale: string;
  if (value < 30) { verdict = 'bullish'; rationale = `Oversold at ${NUM(value, 1)} — sellers may be exhausted.`; }
  else if (value < 40) { verdict = 'bullish'; rationale = `Weakening momentum at ${NUM(value, 1)}, bouncing off oversold.`; }
  else if (value > 70) { verdict = 'bearish'; rationale = `Overbought at ${NUM(value, 1)} — pullback risk rising.`; }
  else if (value > 60) { verdict = 'bearish'; rationale = `Hot at ${NUM(value, 1)}, approaching overbought.`; }
  else { verdict = 'neutral'; rationale = `Neutral at ${NUM(value, 1)}.`; }
  return {
    id: 'rsi-14',
    name: 'RSI (14)',
    termId: 'rsi',
    value,
    display: NUM(value, 1),
    verdict,
    rationale,
    history: tail(series),
  };
}

function macdIndicator(closes: number[]): Indicator {
  const { hist, signalLine, macdLine } = macd(closes);
  const last = lastFinite(hist);
  // The previous histogram tells us whether we just crossed the zero line —
  // a fresh sign-flip is the strongest MACD signal.
  let prev: number | null = null;
  for (let i = hist.length - 2; i >= 0; i--) if (Number.isFinite(hist[i])) { prev = hist[i]; break; }
  if (last == null) return notReady('macd', 'MACD (12·26·9)', 'macd', 'Need 35+ days of prices.');
  let verdict: Verdict;
  let rationale: string;
  if (last > 0 && (prev ?? 0) <= 0) { verdict = 'bullish'; rationale = `Bullish crossover — histogram just turned positive.`; }
  else if (last > 0) { verdict = 'bullish'; rationale = `MACD above its signal line — uptrend in force.`; }
  else if (last < 0 && (prev ?? 0) >= 0) { verdict = 'bearish'; rationale = `Bearish crossover — histogram just turned negative.`; }
  else if (last < 0) { verdict = 'bearish'; rationale = `MACD below its signal line — downtrend in force.`; }
  else { verdict = 'neutral'; rationale = 'MACD flat against its signal.'; }
  const ml = lastFinite(macdLine);
  const sl = lastFinite(signalLine);
  return {
    id: 'macd',
    name: 'MACD (12·26·9)',
    termId: 'macd',
    value: last,
    display: (last >= 0 ? '+' : '') + NUM(last, 3),
    verdict,
    rationale,
    context: [
      ml != null ? { label: 'MACD line', value: NUM(ml, 3) } : null,
      sl != null ? { label: 'Signal line', value: NUM(sl, 3) } : null,
    ].filter(Boolean) as { label: string; value: string }[],
    history: tail(hist),
  };
}

function maCrossIndicator(closes: number[]): Indicator {
  const sma20Series = sma(closes, 20);
  const sma50Series = sma(closes, 50);
  const sma20 = lastFinite(sma20Series);
  const sma50 = lastFinite(sma50Series);
  const price = closes[closes.length - 1];
  if (sma20 == null || sma50 == null) return notReady('ma-cross', 'Moving Avg Cross (20·50)', 'sma', 'Need 50+ days of prices.');
  let verdict: Verdict;
  let rationale: string;
  if (price > sma20 && sma20 > sma50) { verdict = 'bullish'; rationale = `Price above SMA20 above SMA50 — clean uptrend.`; }
  else if (price < sma20 && sma20 < sma50) { verdict = 'bearish'; rationale = `Price below SMA20 below SMA50 — clean downtrend.`; }
  else if (price > sma20 && sma20 < sma50) { verdict = 'bullish'; rationale = `Price reclaimed SMA20 — early reversal hint.`; }
  else { verdict = 'neutral'; rationale = `Mixed alignment — no clear trend.`; }
  // Spread of price vs SMA50 over time, expressed the same way as the
  // headline reading. Crossing zero corresponds to the cross of price
  // through the slow average — that's what the sparkline visualises.
  const history: number[] = [];
  for (let i = Math.max(0, closes.length - HISTORY_LEN); i < closes.length; i++) {
    const m = sma50Series[i];
    history.push(Number.isFinite(m) && m !== 0 ? closes[i] / m - 1 : NaN);
  }
  return {
    id: 'ma-cross',
    name: 'Moving Avg Cross (20·50)',
    termId: 'sma',
    value: ((price - sma50) / sma50),
    display: PCT((price - sma50) / sma50),
    verdict,
    rationale,
    context: [
      { label: 'SMA 20', value: NUM(sma20, 2) },
      { label: 'SMA 50', value: NUM(sma50, 2) },
      { label: 'Price', value: NUM(price, 2) },
    ],
    history,
  };
}

function bollingerIndicator(closes: number[]): Indicator {
  const { upper, lower } = bollinger(closes);
  const u = lastFinite(upper);
  const l = lastFinite(lower);
  const price = closes[closes.length - 1];
  if (u == null || l == null) return notReady('bollinger', 'Bollinger Bands (20·2)', 'bollinger-bands', 'Need 20+ days of prices.');
  let verdict: Verdict;
  let rationale: string;
  if (price <= l) { verdict = 'bullish'; rationale = `At or below the lower band — stretched to the downside.`; }
  else if (price >= u) { verdict = 'bearish'; rationale = `At or above the upper band — stretched to the upside.`; }
  else {
    const pos = (price - l) / (u - l);
    if (pos < 0.3) { verdict = 'bullish'; rationale = `Near the lower band (${(pos * 100).toFixed(0)}%) — leaning oversold.`; }
    else if (pos > 0.7) { verdict = 'bearish'; rationale = `Near the upper band (${(pos * 100).toFixed(0)}%) — leaning overbought.`; }
    else { verdict = 'neutral'; rationale = `Mid-band at ${(pos * 100).toFixed(0)}% — typical range.`; }
  }
  const pos = (price - l) / Math.max(u - l, 1e-9);
  // Pointwise band position over time (clamped to [0,1] to match how the
  // headline is read — "0% = at lower band, 100% = at upper band").
  const history: number[] = [];
  for (let i = Math.max(0, closes.length - HISTORY_LEN); i < closes.length; i++) {
    const ui = upper[i];
    const li = lower[i];
    if (!Number.isFinite(ui) || !Number.isFinite(li) || ui === li) {
      history.push(NaN);
      continue;
    }
    const p = (closes[i] - li) / (ui - li);
    history.push(Math.min(1, Math.max(0, p)));
  }
  return {
    id: 'bollinger',
    name: 'Bollinger Bands (20·2)',
    termId: 'bollinger-bands',
    value: pos,
    display: `${(pos * 100).toFixed(0)}% of band`,
    verdict,
    rationale,
    context: [
      { label: 'Upper', value: NUM(u, 2) },
      { label: 'Lower', value: NUM(l, 2) },
    ],
    history,
  };
}

function rangeIndicator(closes: number[]): Indicator {
  const { value, high, low } = rangePosition(closes, 252);
  if (value == null) return notReady('range-52w', '52-Week Range', 'fifty-two-week-range', 'Need price history.');
  let verdict: Verdict;
  let rationale: string;
  // Buying near 52w lows is the textbook value setup; near highs, the asset
  // is priced for momentum and concentration risk rises.
  if (value < 0.25) { verdict = 'bullish'; rationale = `Near the 52-week low — value zone, watch for support.`; }
  else if (value > 0.85) { verdict = 'bearish'; rationale = `Near the 52-week high — limited room before resistance.`; }
  else { verdict = 'neutral'; rationale = `Mid-range at ${(value * 100).toFixed(0)}% of the 52-week band.`; }
  return {
    id: 'range-52w',
    name: '52-Week Range',
    termId: 'fifty-two-week-range',
    value,
    display: `${(value * 100).toFixed(0)}% of range`,
    verdict,
    rationale,
    context: [
      { label: 'High', value: NUM(high, 2) },
      { label: 'Low', value: NUM(low, 2) },
    ],
  };
}

function momentumIndicator(closes: number[]): Indicator {
  const r1m = trailingReturn(closes, 22);
  const r3m = trailingReturn(closes, 66);
  if (r1m == null) return notReady('momentum', 'Momentum (1m / 3m)', 'momentum', 'Need 22+ days of prices.');
  let verdict: Verdict;
  let rationale: string;
  if (r1m > 0.05 && (r3m ?? 0) > 0) { verdict = 'bullish'; rationale = `Up ${PCT(r1m)} this month — trend intact.`; }
  else if (r1m < -0.05 && (r3m ?? 0) < 0) { verdict = 'bearish'; rationale = `Down ${PCT(r1m)} this month — trend weak.`; }
  else { verdict = 'neutral'; rationale = `Choppy — ${PCT(r1m)} this month.`; }
  // Trailing 22-day return at each of the last HISTORY_LEN days. Cheap —
  // each point is a single divide.
  const history: number[] = [];
  for (let i = Math.max(22, closes.length - HISTORY_LEN); i < closes.length; i++) {
    const a = closes[i];
    const b = closes[i - 22];
    history.push(b > 0 ? a / b - 1 : NaN);
  }
  return {
    id: 'momentum',
    name: 'Momentum (1m / 3m)',
    termId: 'momentum',
    value: r1m,
    display: PCT(r1m),
    verdict,
    rationale,
    context: r3m != null ? [{ label: '3-month', value: PCT(r3m) }] : undefined,
    history,
  };
}

function volatilityIndicator(closes: number[]): Indicator {
  const v = volatility(closes, 30);
  if (v == null) return notReady('vol-30', 'Volatility (30d annualized)', 'volatility', 'Need 31+ days of prices.');
  // Volatility doesn't vote on direction — it's a risk gauge. We mark it
  // neutral so it doesn't tilt the buy/hold/sell score, but the rationale
  // still teaches the user what the number means for them.
  const display = `${(v * 100).toFixed(1)}%`;
  let rationale: string;
  if (v < 0.15) rationale = `Calm — annualised swings around ${display}.`;
  else if (v < 0.30) rationale = `Typical — annualised swings around ${display}.`;
  else if (v < 0.50) rationale = `Elevated — expect bigger daily moves (${display}).`;
  else rationale = `High — the asset moves fast, size positions accordingly (${display}).`;
  return {
    id: 'vol-30',
    name: 'Volatility (30d annualized)',
    termId: 'volatility',
    value: v,
    display,
    verdict: 'neutral',
    rationale,
  };
}

function notReady(id: string, name: string, termId: string, rationale: string): Indicator {
  return { id, name, termId, value: null, display: '—', verdict: 'neutral', rationale };
}

export function computeIndicators(closes: number[]): Indicator[] {
  return [
    rsiIndicator(closes),
    macdIndicator(closes),
    maCrossIndicator(closes),
    bollingerIndicator(closes),
    rangeIndicator(closes),
    momentumIndicator(closes),
    volatilityIndicator(closes),
  ];
}

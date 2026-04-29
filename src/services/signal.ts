// Aggregate a list of indicator readings into a single recommendation.
//
// Mirrors the weighted vote in bot/markets/*/analyzer.py:compute_signal_score:
// each indicator contributes a signed score; the totals bucket as
//   ≥ 40   STRONG_BUY
//   ≥ 15   BUY
//   ≤ -15  SELL
//   ≤ -40  STRONG_SELL
//   else   HOLD
//
// Indicator weights are kept explicit per indicator id so they're easy to
// tune without touching the indicator engine itself. Volatility doesn't vote
// — it's reported as risk context.

import type { Indicator } from './indicators/types';
import { computeIndicators } from './indicators';

export type Recommendation = 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';

export type Signal = {
  recommendation: Recommendation;
  // Composite score in the −100..+100 range. Useful as a confidence dial.
  score: number;
  // Counts of how each indicator voted, for the verdict header.
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
};

// Weight per indicator, by id. The shape matches the bot's analyzer (RSI/MACD
// each get the largest swing weight, MA-cross/Bollinger a touch less, range
// and momentum smaller). Adjust here only — the indicator engine stays neutral.
const WEIGHTS: Record<string, number> = {
  'rsi-14': 20,
  macd: 20,
  'ma-cross': 15,
  bollinger: 15,
  'range-52w': 10,
  momentum: 10,
  'vol-30': 0, // risk gauge, doesn't vote
};

export function computeSignal(indicators: Indicator[]): Signal {
  let score = 0;
  let bullish = 0;
  let bearish = 0;
  let neutral = 0;
  for (const ind of indicators) {
    const w = WEIGHTS[ind.id] ?? 0;
    if (ind.value == null || w === 0) {
      if (w !== 0) neutral += 1; // missing data counts as a neutral vote
      continue;
    }
    if (ind.verdict === 'bullish') {
      score += w;
      bullish += 1;
    } else if (ind.verdict === 'bearish') {
      score -= w;
      bearish += 1;
    } else {
      neutral += 1;
    }
  }
  score = Math.max(-100, Math.min(100, score));

  let recommendation: Recommendation;
  if (score >= 40) recommendation = 'STRONG_BUY';
  else if (score >= 15) recommendation = 'BUY';
  else if (score <= -40) recommendation = 'STRONG_SELL';
  else if (score <= -15) recommendation = 'SELL';
  else recommendation = 'HOLD';

  return {
    recommendation,
    score,
    bullishCount: bullish,
    bearishCount: bearish,
    neutralCount: neutral,
  };
}

// Composite score for each of the last `lookback` trading days. Each
// point is computed by re-running the full indicator engine on the
// truncated closes series — expensive enough to keep cheaply memoized in
// the UI, cheap enough to run once per asset detail mount. NaN is
// reported for early days when the indicators don't yet have enough
// history to produce a finite reading.
export function computeScoreHistory(closes: number[], lookback = 90): number[] {
  const start = Math.max(0, closes.length - lookback);
  const out: number[] = [];
  for (let t = start; t < closes.length; t++) {
    // Need at least one indicator with a value to call the score finite.
    // Smallest indicator warm-up is RSI(14) at 15 closes.
    if (t < 15) {
      out.push(NaN);
      continue;
    }
    const sub = closes.slice(0, t + 1);
    const indicators = computeIndicators(sub);
    out.push(computeSignal(indicators).score);
  }
  return out;
}

// Convenience labels and colours for the UI.
export function recommendationLabel(r: Recommendation): string {
  switch (r) {
    case 'STRONG_BUY': return 'Strong Buy';
    case 'BUY': return 'Buy';
    case 'HOLD': return 'Hold';
    case 'SELL': return 'Sell';
    case 'STRONG_SELL': return 'Strong Sell';
  }
}

// Returns one of the design-token colour names so the UI layer maps it.
// Bullish → gain, bearish → loss, hold → ink50.
export function recommendationTone(r: Recommendation): 'gain' | 'loss' | 'neutral' {
  if (r === 'STRONG_BUY' || r === 'BUY') return 'gain';
  if (r === 'STRONG_SELL' || r === 'SELL') return 'loss';
  return 'neutral';
}

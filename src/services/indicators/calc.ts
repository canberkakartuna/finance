// Pure technical-indicator math. All functions take a series of daily closes
// (oldest first, plain decimal numbers) and return either an array aligned
// to the input (with NaN for the warm-up window) or a single latest value.
//
// Ported from the Python `ta` library's behaviour as used in bot/markets/*.

export function sma(closes: number[], window: number): number[] {
  const out: number[] = new Array(closes.length).fill(NaN);
  if (closes.length < window) return out;
  let sum = 0;
  for (let i = 0; i < window; i++) sum += closes[i];
  out[window - 1] = sum / window;
  for (let i = window; i < closes.length; i++) {
    sum += closes[i] - closes[i - window];
    out[i] = sum / window;
  }
  return out;
}

// Standard EMA with the typical seeding: first value = SMA over the first
// `window` closes, subsequent values use the smoothing factor 2/(window+1).
export function ema(closes: number[], window: number): number[] {
  const out: number[] = new Array(closes.length).fill(NaN);
  if (closes.length < window) return out;
  const k = 2 / (window + 1);
  let seed = 0;
  for (let i = 0; i < window; i++) seed += closes[i];
  out[window - 1] = seed / window;
  for (let i = window; i < closes.length; i++) {
    out[i] = closes[i] * k + out[i - 1] * (1 - k);
  }
  return out;
}

// RSI(14) using Wilder's smoothing (the convention `ta.momentum.rsi` uses).
export function rsi(closes: number[], window = 14): number[] {
  const out: number[] = new Array(closes.length).fill(NaN);
  if (closes.length <= window) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= window; i++) {
    const ch = closes[i] - closes[i - 1];
    if (ch >= 0) gainSum += ch;
    else lossSum -= ch;
  }
  let avgGain = gainSum / window;
  let avgLoss = lossSum / window;
  out[window] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = window + 1; i < closes.length; i++) {
    const ch = closes[i] - closes[i - 1];
    const gain = ch > 0 ? ch : 0;
    const loss = ch < 0 ? -ch : 0;
    avgGain = (avgGain * (window - 1) + gain) / window;
    avgLoss = (avgLoss * (window - 1) + loss) / window;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

// MACD: 12-period EMA minus 26-period EMA. Signal line = 9-period EMA of MACD.
// Histogram = MACD − signal. Returns the latest reading + the previous one
// (so the consumer can detect a sign-flip on the histogram).
export function macd(closes: number[], fast = 12, slow = 26, signal = 9) {
  const fastE = ema(closes, fast);
  const slowE = ema(closes, slow);
  const macdLine: number[] = closes.map((_, i) =>
    Number.isFinite(fastE[i]) && Number.isFinite(slowE[i]) ? fastE[i] - slowE[i] : NaN,
  );
  // Signal line is the EMA of the macd line, but we have to ema only the
  // valid tail (skip the leading NaNs from the slower EMA).
  const start = macdLine.findIndex((v) => Number.isFinite(v));
  const tail = start === -1 ? [] : macdLine.slice(start);
  const sigTail = tail.length >= signal ? ema(tail, signal) : [];
  const signalLine: number[] = new Array(closes.length).fill(NaN);
  if (sigTail.length) {
    for (let i = 0; i < sigTail.length; i++) signalLine[start + i] = sigTail[i];
  }
  const hist: number[] = closes.map((_, i) =>
    Number.isFinite(macdLine[i]) && Number.isFinite(signalLine[i])
      ? macdLine[i] - signalLine[i]
      : NaN,
  );
  return { macdLine, signalLine, hist };
}

// Bollinger Bands: SMA(20) ± 2 × stdev(20).
export function bollinger(closes: number[], window = 20, mult = 2) {
  const mid = sma(closes, window);
  const upper: number[] = new Array(closes.length).fill(NaN);
  const lower: number[] = new Array(closes.length).fill(NaN);
  for (let i = window - 1; i < closes.length; i++) {
    let sumSq = 0;
    const m = mid[i];
    for (let j = i - window + 1; j <= i; j++) sumSq += (closes[j] - m) ** 2;
    const sd = Math.sqrt(sumSq / window);
    upper[i] = m + mult * sd;
    lower[i] = m - mult * sd;
  }
  return { upper, mid, lower };
}

// 52-week range position: where the latest close sits between the 252-day
// high and low, expressed as 0..1 (0 = at low, 1 = at high). Falls back to
// whatever window is available when there's < 252 days of history.
export function rangePosition(closes: number[], window = 252): { value: number | null; high: number; low: number } {
  if (closes.length === 0) return { value: null, high: NaN, low: NaN };
  const w = Math.min(window, closes.length);
  const slice = closes.slice(closes.length - w);
  const high = Math.max(...slice);
  const low = Math.min(...slice);
  const last = closes[closes.length - 1];
  if (high === low) return { value: 0.5, high, low };
  return { value: (last - low) / (high - low), high, low };
}

// Annualised standard deviation of daily log-returns over the last `window`
// days. Reported as a percent (e.g. 0.32 → 32% annualised vol).
export function volatility(closes: number[], window = 30): number | null {
  if (closes.length < window + 1) return null;
  const rets: number[] = [];
  for (let i = closes.length - window; i < closes.length; i++) {
    const prev = closes[i - 1];
    if (prev <= 0) continue;
    rets.push(Math.log(closes[i] / prev));
  }
  if (rets.length < 2) return null;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252);
}

// Trailing return over the last `n` days, as a fraction (0.052 = +5.2%).
export function trailingReturn(closes: number[], n: number): number | null {
  if (closes.length <= n) return null;
  const a = closes[closes.length - 1];
  const b = closes[closes.length - 1 - n];
  if (b <= 0) return null;
  return a / b - 1;
}

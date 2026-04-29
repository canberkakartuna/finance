// A single indicator reading on a price series. Each indicator is computed
// as a pure function over `closes` (daily close prices, oldest first, decimal
// numbers in the asset's native currency) and returns this shape.
//
// `verdict` is the indicator's vote — bullish (lean buy), neutral (hold), or
// bearish (lean sell). The signal aggregator (services/signal.ts) tallies
// these votes into a single BUY / HOLD / SELL recommendation.
//
// `termId` is the glossary entry id so the UI can wrap each indicator in a
// GlossaryLink — this is the learning loop. Tap an indicator → read what it
// means and how it's calculated.

export type Verdict = 'bullish' | 'neutral' | 'bearish';

export type Indicator = {
  id: string;          // stable id, e.g. 'rsi-14'
  name: string;        // display name, e.g. 'RSI (14)'
  termId: string;      // glossary entry id, e.g. 'rsi'
  value: number | null; // raw numeric reading; null when not enough data
  display: string;     // formatted value for UI, e.g. '54.3' or '+1.8%'
  verdict: Verdict;
  rationale: string;   // one-line plain-language explanation
  // Optional secondary lines for the detail view: paired numbers like the
  // SMA50 and SMA200 levels, or the MACD signal line.
  context?: { label: string; value: string }[];
  // Recent values of the indicator's own reading (oldest first, NaN for
  // points where the indicator wasn't yet ready). Used by the asset detail
  // screen to draw a tiny sparkline of the indicator over time.
  history?: number[];
};

import { fromMinor } from '@utils/minor-units';

function thousands(s: string): string {
  const [whole, frac] = s.split('.');
  const negative = whole.startsWith('-');
  const abs = negative ? whole.slice(1) : whole;
  const grouped = abs.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negative ? '-' : '') + (frac !== undefined ? `${grouped}.${frac}` : grouped);
}

export type FormatMoneyOpts = {
  symbol?: boolean;     // include ₺ prefix
  sign?: boolean;       // force +/- prefix on positive
  precision?: number;   // override decimal places (default 2 for TRY)
};

export function formatTRY(minor: bigint, opts: FormatMoneyOpts = {}): string {
  const precision = opts.precision ?? 2;
  const symbol = opts.symbol ?? true;
  const sign = opts.sign ?? false;

  const grouped = thousands(fromMinor(minor, precision));
  const body = symbol ? `₺ ${grouped.replace('-', '')}` : grouped.replace('-', '');
  const negative = minor < 0n;
  if (negative) return `−${body}`;
  if (sign && minor > 0n) return `+${body}`;
  return body;
}

export function formatUSD(minor: bigint, opts: FormatMoneyOpts = {}): string {
  const precision = opts.precision ?? 2;
  const grouped = thousands(fromMinor(minor, precision));
  const sign = opts.sign ?? false;
  const negative = minor < 0n;
  const symbol = opts.symbol ?? true;
  const body = symbol ? `$ ${grouped.replace('-', '')}` : grouped.replace('-', '');
  if (negative) return `−${body}`;
  if (sign && minor > 0n) return `+${body}`;
  return body;
}

// Splits a money minor-unit value into [whole, fraction] for hero treatments
// where the fraction renders smaller (e.g. "847,329" + ".42").
export function splitMoney(minor: bigint, precision = 2): { whole: string; frac: string; negative: boolean } {
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const display = fromMinor(abs, precision);
  const [w, f = ''] = display.split('.');
  return { whole: thousands(w), frac: f, negative };
}

// value is a fraction (0.0218 → "+2.18%").
export function formatPct(value: number, opts: { sign?: boolean; precision?: number } = {}): string {
  const precision = opts.precision ?? 2;
  const sign = opts.sign ?? false;
  if (!Number.isFinite(value)) return '—';
  const pct = value * 100;
  const formatted = `${Math.abs(pct).toFixed(precision)}%`;
  if (pct < 0) return `−${formatted}`;
  if (sign && pct > 0) return `+${formatted}`;
  if (pct === 0) return `±${formatted}`;
  return formatted;
}

export function formatQty(minor: bigint, precision: number, unit?: string): string {
  const grouped = thousands(fromMinor(minor, precision)).replace(/\.?0+$/, '');
  return unit ? `${grouped} ${unit}` : grouped;
}

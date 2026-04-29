// Money is stored as integer minor units (e.g. kuruş for TRY, cents for USD,
// satoshis for BTC). Never use JS floats for money. Use these helpers at the
// boundary between display strings and stored values.

export function toMinor(display: string, precision: number): bigint {
  const trimmed = display.trim().replace(/[\s,_]/g, '');
  if (trimmed === '' || trimmed === '-') {
    throw new Error(`toMinor: empty input`);
  }
  const negative = trimmed.startsWith('-');
  const abs = negative ? trimmed.slice(1) : trimmed;

  const parts = abs.split('.');
  if (parts.length > 2) throw new Error(`toMinor: bad number "${display}"`);
  const whole = parts[0] ?? '';
  const frac = parts[1] ?? '';
  if (whole && !/^\d+$/.test(whole)) throw new Error(`toMinor: bad whole "${display}"`);
  if (frac && !/^\d+$/.test(frac)) throw new Error(`toMinor: bad frac "${display}"`);

  const padded = frac.padEnd(precision, '0').slice(0, precision);
  const digits = (whole || '0') + padded;
  const result = BigInt(digits);
  return negative ? -result : result;
}

export function fromMinor(value: bigint, precision: number): string {
  if (precision === 0) return value.toString();
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const padded = abs.toString().padStart(precision + 1, '0');
  const whole = padded.slice(0, padded.length - precision);
  const frac = padded.slice(padded.length - precision);
  return (negative ? '-' : '') + whole + '.' + frac;
}

// Lossy — for display arithmetic only, never for storage.
export function toNumber(value: bigint, precision: number): number {
  return Number(fromMinor(value, precision));
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

export function dayStartSeconds(d: Date = new Date()): number {
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor(day.getTime() / 1000);
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatDateShort(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  return `${d.getDate().toString().padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDayHeader(d: Date = new Date()): string {
  return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

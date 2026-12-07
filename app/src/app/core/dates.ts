const KL_OFFSET_MIN = 8 * 60;

const pad = (n: number) => String(n).padStart(2, '0');
const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Today's date (YYYY-MM-DD) in Asia/Kuala_Lumpur (UTC+8, no DST). */
export function todayKL(now = new Date()): string {
  return fmt(new Date(now.getTime() + KL_OFFSET_MIN * 60_000));
}

export function addDays(date: string, n: number): string {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

/** All dates of a month given as YYYY-MM. */
export function monthDates(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`);
}

/** Monday-start weeks of a month, cut at the month's edges (as in the roster sheet). */
export function weeksOfMonth(month: string): string[][] {
  const weeks: string[][] = [];
  for (const d of monthDates(month)) {
    if (!weeks.length || weekday(d) === 1) weeks.push([]);
    weeks.at(-1)!.push(d);
  }
  return weeks;
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: string): number {
  return parse(date).getUTCDay();
}

/** The Monday on or before a date. */
export function mondayOf(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

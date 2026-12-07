/** A normal day is 8 hours including the 1-hour break; anything past that is OT. */
export const NORMAL_DAY_HOURS = 8;

const round = (n: number, dp: number) => Math.round(n * 10 ** dp + Number.EPSILON) / 10 ** dp;

export function otHours(clockIn: Date, clockOut: Date): number {
  const hours = (clockOut.getTime() - clockIn.getTime()) / 3_600_000;
  return Math.max(0, round(hours - NORMAL_DAY_HOURS, 1));
}

/** OT hourly rate = basic / 26 / 8 × 1.5, rounded to sen. */
export function otRate(basic: number): number {
  return round((basic / 26 / 8) * 1.5, 2);
}

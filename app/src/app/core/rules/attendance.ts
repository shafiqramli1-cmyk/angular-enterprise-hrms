export const LATE_GRACE_MIN = 5;

/** Minutes between the rostered start (HH:mm on `date`, Malaysia time) and the clock-in; 0 if early. */
export function lateMinutes(clockIn: Date, shiftStart: string, date: string): number {
  const start = new Date(`${date}T${shiftStart}:00+08:00`);
  return Math.max(0, Math.floor((clockIn.getTime() - start.getTime()) / 60_000));
}

export function isLate(minutes: number): boolean {
  return minutes > LATE_GRACE_MIN;
}

// Hours are published intervals, not live check-in availability. Minutes above 1440
// represent a shift that ends the next day. 0 = Sunday, 7 = public holiday.
export type Hours = Record<string, number[][]>;
export type TimeFilter = "now" | "evening" | "sunday" | "holiday";
const day = 86400000;
const holidays: Record<number, number[]> = {
  // Korean government calendar (월력요항), including substitute days.
  2026: [101, 216, 217, 218, 301, 302, 501, 505, 524, 525, 603, 606, 717, 815, 817, 924, 925, 926, 1003, 1005, 1009, 1225],
  2027: [101, 206, 207, 208, 209, 301, 501, 503, 505, 513, 606, 717, 719, 815, 816, 914, 915, 916, 1003, 1004, 1009, 1011, 1225, 1227],
};

function index(date: Date) {
  const year = holidays[date.getUTCFullYear()];
  if (!year) return -1; // No calendar loaded. Do not assume a regular working day.
  return year.includes((date.getUTCMonth() + 1) * 100 + date.getUTCDate()) ? 7 : date.getUTCDay();
}

export const timeLabel = (n: number) =>
  String(Math.floor(n / 60) % 24).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

export function schedule(hours: Hours | undefined, now: number, closed: boolean) {
  const kst = new Date(now + 9 * 3600000);
  const minute = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const today = hours?.[index(kst)] ?? [];
  const yesterday = hours?.[index(new Date(+kst - day))] ?? [];
  const carry = index(kst) === -1 ? [] : yesterday.filter(([, b]) => b > 1440).map(([, b]) => [0, b - 1440]);
  const slots = closed ? [] : [...carry, ...today];
  const current = slots.find(([a, b]) => a <= minute && minute < b);
  return {
    now: !!current,
    until: current ? timeLabel(current[1]) : "",
    evening: slots.some(([a, b]) => a < 1440 && b > 18 * 60),
    sunday: !closed && !!hours?.[0]?.length,
    holiday: !closed && !!hours?.[7]?.length,
    slots,
  };
}

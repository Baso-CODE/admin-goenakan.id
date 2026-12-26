export const FIRST_DATE_ONLY = "0001-01-01";
export const LAST_DATE_ONLY = "9999-12-31";

export function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return false;
  const year = Number(parts[1]), month = Number(parts[2]), day = Number(parts[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** A calendar day is wall-clock local, not a UTC timestamp.
 * Noon avoids midnight DST transitions; setFullYear handles years 1–99.
 */
export function parseLocalDateOnly(value: string): Date | undefined {
  if (!isDateOnly(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setHours(12, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date : undefined;
}

export function formatLocalDateOnly(date?: Date): string {
  if (!date || !Number.isFinite(date.getTime())) return "";
  const value = String(date.getFullYear()).padStart(4, "0") + "-" +
    String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  return isDateOnly(value) ? value : "";
}

export function earlierDateOnly(a?: string, b?: string): string | undefined {
  if (!isDateOnly(a)) return isDateOnly(b) ? b : undefined;
  if (!isDateOnly(b)) return a;
  return a < b ? a : b;
}

export function dateOnlyBounds(min?: string, max?: string) {
  const lower = min || FIRST_DATE_ONLY;
  const upper = max || LAST_DATE_ONLY;
  return { min: lower, max: upper,
    valid: isDateOnly(lower) && isDateOnly(upper) && lower <= upper };
}

export function dateOnlyInBounds(value: unknown, min?: string, max?: string): boolean {
  const bounds = dateOnlyBounds(min, max);
  return bounds.valid && isDateOnly(value) && value >= bounds.min && value <= bounds.max;
}

export function clampCalendarDay(value: string, min?: string, max?: string, today = formatLocalDateOnly(new Date())): string {
  const bounds = dateOnlyBounds(min, max);
  const day = isDateOnly(value) ? value : isDateOnly(today) ? today : "2000-01-01";
  if (!bounds.valid) return day;
  return day < bounds.min ? bounds.min : day > bounds.max ? bounds.max : day;
}

/** Use a moving window for the native year dropdown instead of mounting thousands
 * of options. A direct year jump reaches every year allowed by the actual bounds.
 */
export function calendarYearWindow(month: Date, min?: string, max?: string) {
  const bounds = dateOnlyBounds(min, max);
  if (!bounds.valid) return { startMonth: undefined, endMonth: undefined, hasMoreYears: false };
  const firstYear = Number(bounds.min.slice(0, 4)), lastYear = Number(bounds.max.slice(0, 4));
  const year = Math.max(firstYear, Math.min(lastYear, month.getFullYear()));
  const begin = Math.max(firstYear, year - 50), end = Math.min(lastYear, year + 50);
  const start = begin === firstYear ? bounds.min : String(begin).padStart(4, "0") + "-01-01";
  const finish = end === lastYear ? bounds.max : String(end).padStart(4, "0") + "-12-31";
  return {
    startMonth: parseLocalDateOnly(start.slice(0, 7) + "-01"),
    endMonth: parseLocalDateOnly(finish.slice(0, 7) + "-01"),
    hasMoreYears: begin > firstYear || end < lastYear,
  };
}

export function jumpCalendarYear(yearText: string, currentMonth: Date, min?: string, max?: string): Date | undefined {
  const bounds = dateOnlyBounds(min, max);
  if (!bounds.valid || !/^\d{1,4}$/.test(yearText)) return undefined;
  const year = Number(yearText);
  if (year < Number(bounds.min.slice(0, 4)) || year > Number(bounds.max.slice(0, 4))) return undefined;
  const day = String(year).padStart(4, "0") + "-" + String(currentMonth.getMonth() + 1).padStart(2, "0") + "-01";
  const clamped = clampCalendarDay(day, min, max);
  return parseLocalDateOnly(clamped.slice(0, 7) + "-01");
}

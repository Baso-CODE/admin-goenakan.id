/** Calendar comparison policy shared by all dashboard date filters. */
export interface DateSelection {
  range: string;
  startDate: string;
  endDate: string;
}
export interface ComparisonSelection {
  compareEnabled: boolean;
  compareStartDate: string;
  compareEndDate: string;
}
export type PeriodSelection = DateSelection & ComparisonSelection;
export const EMPTY_COMPARISON: ComparisonSelection = {
  compareEnabled: false,
  compareStartDate: "",
  compareEndDate: "",
};
export interface AnalyticsPeriodData {
  period: { start: string; end: string };
}
const DAY_MS = 86_400_000;
export const jakartaDate = (date = new Date()): string =>
  new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

export function calendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validateCalendarRange(start: string, end: string, today = jakartaDate()): string | null {
  if (!calendarDate(start) || !calendarDate(end)) return "Start Date dan End Date wajib valid.";
  if (start > end) return "Start Date tidak boleh melebihi End Date.";
  if (end > today) return "End Date tidak boleh melebihi hari ini (WIB).";
  if ((Date.parse(end) - Date.parse(start)) / DAY_MS + 1 > 366) return "Custom range maksimal 366 hari kalender.";
  return null;
}
export function validatePeriodSelection(value: PeriodSelection, today = jakartaDate()): string | null {
  if (value.compareEnabled && value.range !== "custom") return "Pilih Custom Range untuk periode utama.";
  if (value.range === "custom") {
    const primary = validateCalendarRange(value.startDate, value.endDate, today);
    if (primary) return "Periode utama: " + primary;
  }
  if (value.compareEnabled) {
    const comparison = validateCalendarRange(value.compareStartDate, value.compareEndDate, today);
    if (comparison) return "Periode pembanding: " + comparison;
  }
  return null;
}

export function periodParams(value: PeriodSelection, comparison = false): URLSearchParams {
  const range = comparison ? "custom" : value.range;
  const params = new URLSearchParams({ range });
  if (range === "custom") {
    params.set("startDate", comparison ? value.compareStartDate : value.startDate);
    params.set("endDate", comparison ? value.compareEndDate : value.endDate);
  }
  return params;
}

export function periodSelectionChanged(draft: PeriodSelection, applied: PeriodSelection): boolean {
  return draft.range !== applied.range ||
    (draft.range === "custom" && (draft.startDate !== applied.startDate || draft.endDate !== applied.endDate)) ||
    draft.compareEnabled !== applied.compareEnabled ||
    (draft.compareEnabled && (draft.compareStartDate !== applied.compareStartDate || draft.compareEndDate !== applied.compareEndDate));
}
type FetchApi = (endpoint: string, options?: RequestInit) => Promise<Response>;
type RequestOptions = {
  signal: AbortSignal;
  extra?: Record<string, string>;
  comparisonExtra?: Record<string, string>;
};
function validPeriod(value: unknown): value is AnalyticsPeriodData {
  if (!value || typeof value !== "object" || !("period" in value)) return false;
  const period = (value as AnalyticsPeriodData).period;
  return Boolean(period && typeof period.start === "string" && typeof period.end === "string" &&
    Number.isFinite(Date.parse(period.start)) && Number.isFinite(Date.parse(period.end)) &&
    Date.parse(period.start) <= Date.parse(period.end));
}

/** Reuse the same secured endpoint; never synthesize missing metrics. */
export async function fetchPeriodPair<T extends AnalyticsPeriodData>(
  fetchApi: FetchApi, endpoint: string, selection: PeriodSelection, options: RequestOptions,
): Promise<{primary: T; comparison: T | null; comparisonError: string | null}> {
  const read = async (comparison: boolean): Promise<T> => {
    const params = periodParams(selection, comparison);
    for (const [key, value] of Object.entries({ ...options.extra, ...(comparison ? options.comparisonExtra : {}) })) {
      if (["range", "startDate", "endDate"].includes(key)) throw new Error("Reserved analytics period parameter.");
      params.set(key, value);
    }
    const response = await fetchApi(endpoint + "?" + params.toString(), {signal: options.signal, cache: "no-store"});
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success || !validPeriod(json.data)) {
      throw new Error(typeof json?.message === "string" ? json.message : "Gagal memuat data analytics.");
    }
    if (params.get("range") === "custom") {
      const {start, end} = (json.data as AnalyticsPeriodData).period;
      if (Date.parse(start) !== Date.parse(params.get("startDate") + "T00:00:00.000+07:00") ||
          Date.parse(end) !== Date.parse(params.get("endDate") + "T23:59:59.999+07:00")) {
        throw new Error("Periode dari API tidak sesuai dengan filter. Periksa versi API / timezone.");
      }
    }
    if (params.has("customerType") &&
        (json.data as {customerType?: unknown}).customerType !== params.get("customerType")) {
      throw new Error("Filter pelanggan dari API tidak sesuai. Periksa versi API.");
    }
    const payload = json.data as AnalyticsPeriodData & {metrics?: unknown; logistics?: {metrics?: unknown}};
    const metrics = payload.metrics ?? payload.logistics?.metrics;
    if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) {
      throw new Error("API tidak mengembalikan metrik analytics.");
    }
    return json.data as T;
  };
  // Comparison failure must not discard a successful primary response.
  const primaryPromise = read(false);
  const comparisonPromise = selection.compareEnabled
    ? read(true).then(comparison => ({ comparison, comparisonError: null })).catch((error: unknown) => ({
        comparison: null,
        comparisonError: error instanceof Error ? error.message : "Gagal memuat periode pembanding.",
      }))
    : Promise.resolve({ comparison: null, comparisonError: null });
  const [primary, comparison] = await Promise.all([primaryPromise, comparisonPromise]);
  return { primary, ...comparison };
}

export function formatWibPeriod(period: AnalyticsPeriodData["period"]): string {
  const format = (value: string) => new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
  }).format(new Date(value));
  return format(period.start) + " – " + format(period.end);
}
export function periodDayCount(period: AnalyticsPeriodData["period"]): number {
  return (Date.parse(jakartaDate(new Date(period.end))) - Date.parse(jakartaDate(new Date(period.start)))) / DAY_MS + 1;
}
export type MetricFormat = "number" | "money" | "percent" | "days" | "ratio" | "legacyNominal" | "preciseDays" | "precisePercent";
export type MetricSpec<T> = {
  label: string;
  value: (data: T) => number | null | undefined;
  format?: MetricFormat;
  currency?: (data: T) => string;
};
export function metricSpecs<T, M>(access: (data: T) => M, definitions: readonly (readonly [keyof M, string, MetricFormat?, ((data: T) => string)?])[]): MetricSpec<T>[] {
  return definitions.map(([key, label, format, currency]) => ({
    label, format, currency,
    value: data => {
      const value = access(data)?.[key];
      return typeof value === "number" && Number.isFinite(value) ? value : null;
    },
  }));
}
export function formatMetric(value: number | null | undefined, format: MetricFormat = "number", currency?: string): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  const number = new Intl.NumberFormat("id-ID", {maximumFractionDigits: 2}).format(value);
  // Opt-in for quotation metrics only: a tiny positive value is not an actual zero.
  if (format === "preciseDays" || format === "precisePercent") {
    const precise = value !== 0 && Math.abs(value) < 0.01
      ? (value < 0 ? "−<0,01" : "<0,01") : number;
    return precise + (format === "preciseDays" ? " days" : "%");
  }
  if (format === "money") return (currency || "IDR") + " " + number;
  if (format === "legacyNominal") return number;
  if (format === "percent") return number + "%";
  if (format === "days") return number + " days";
  if (format === "ratio") return number + "×";
  return number;
}
export function metricDelta<T>(row: MetricSpec<T>, primary: T, comparison: T): string {
  if (row.format === "legacyNominal") return "—";
  const a = row.value(primary), b = row.value(comparison);
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return "—";
  const currency = row.currency?.(primary);
  if (row.format === "money" && currency !== row.currency?.(comparison)) return "—";
  const delta = a - b;
  const prefix = delta > 0 ? "+" : "";
  if (row.format === "percent") return prefix + formatMetric(delta) + " pp";
  if (row.format === "precisePercent") return (Math.abs(delta) >= 0.01 ? prefix : "") +
    formatMetric(delta, "precisePercent").replace(/%$/, "") + " pp";
  if (row.format === "preciseDays") return (Math.abs(delta) >= 0.01 ? prefix : "") +
    formatMetric(delta, "preciseDays");
  return prefix + formatMetric(delta, row.format, currency);
}

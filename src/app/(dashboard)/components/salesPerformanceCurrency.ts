import { formatMetric } from "../super-admin/components/shared/periodComparison";

export const SALES_CURRENCY_SCOPE = "master-native-currency-v1" as const;
export type SalesCurrencyMode = "auto" | "manual";

const code = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z0-9]{3,5}$/.test(value);

/** Same IDR/USD code + Indonesian number style used by Sample/PeriodComparison.
 * Compact only for chart ticks; hover and values are full precision to 2 decimals.
 */
export function formatSalesMoney(value: unknown, currency: string, compact = false): string {
  if (typeof value !== "number" || !Number.isFinite(value) || !code(currency)) return "—";
  if (!compact) return formatMetric(value, "money", currency);
  return currency + " " + new Intl.NumberFormat("id-ID", {notation: "compact", maximumFractionDigits: 1}).format(value);
}
const validCount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const validNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value);

/** Reject stale/wrong-scope API responses instead of displaying foreign amounts
 * under the wrong selected currency. A valid zero remains a zero.
 */
export function assertSalesCurrencyResponse(data: unknown, selected: string): void {
  if (!data || typeof data !== "object") throw new Error("Respons Sales Performance tidak tersedia.");
  const row = data as {
    currencyScope?: unknown;
    currencyMode?: unknown;
    currency?: unknown;
    currencies?: unknown;
    observedCurrencies?: unknown;
    metrics?: Record<string, unknown>;
    leaderboard?: Record<string, unknown>[];
    months?: { amounts?: Record<string, unknown> }[];
  };
  if (row.currencyScope !== SALES_CURRENCY_SCOPE ||
      (selected === "auto" ? row.currencyMode !== "auto" : row.currencyMode !== "manual") ||
      !code(row.currency) || !Array.isArray(row.currencies) || !row.currencies.length ||
      row.currencies.some(c => !code(c)) || new Set(row.currencies).size !== row.currencies.length ||
      !row.currencies.includes(row.currency) ||
      !Array.isArray(row.observedCurrencies) ||
      row.observedCurrencies.some(c => !code(c) || !(row.currencies as string[]).includes(c)) ||
      new Set(row.observedCurrencies).size !== row.observedCurrencies.length) {
    throw new Error("Respons mata uang Sales Performance tidak sesuai. Periksa versi API / master Currency.");
  }
  const observed = [...row.observedCurrencies].sort();
  const catalog = [...row.currencies].sort();
  const expected = selected === "auto"
    ? (observed.includes("IDR") ? "IDR" : observed[0] ?? (catalog.includes("IDR") ? "IDR" : catalog[0]))
    : selected;
  if (row.currency !== expected) throw new Error("Mata uang dari API tidak sesuai pilihan aktif.");

  function validMetrics(value: Record<string, unknown> | undefined) {
    if (!value || !validNumber(value.totalSales) || !validNumber(value.grossPaidInvoices) ||
        !validNumber(value.outstandingInvoices) || !validCount(value.salesOrders) ||
        !validCount(value.salesOrdersInCurrency) || !validCount(value.paidInvoicesInCurrency) ||
        !validCount(value.outstandingInvoicesInCurrency) ||
        Number(value.salesOrdersInCurrency) > Number(value.salesOrders) ||
        (value.paidInvoicesInCurrency === 0 && value.grossPaidInvoices !== 0) ||
        (value.outstandingInvoicesInCurrency === 0 && value.outstandingInvoices !== 0) ||
        (!observed.includes(expected) && (value.salesOrdersInCurrency !== 0 || value.paidInvoicesInCurrency !== 0 || value.outstandingInvoicesInCurrency !== 0))) return false;
    return value.salesOrdersInCurrency === 0
      ? value.averageOrderValue === null && value.totalSales === 0
      : validNumber(value.averageOrderValue);
  }
  if (!validMetrics(row.metrics) || !Array.isArray(row.leaderboard) || !row.leaderboard.every(validMetrics) ||
      !Array.isArray(row.months) || row.months.some(m => !m || !m.amounts ||
        typeof m.amounts !== "object" || Array.isArray(m.amounts) || Object.values(m.amounts).some(v => !validNumber(v)))) {
    throw new Error("Metrik mata uang Sales Performance tidak lengkap.");
  }
}

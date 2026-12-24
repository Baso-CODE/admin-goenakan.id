import type { AnalyticsPeriodData } from "../shared/periodComparison";

export const QUOTATION_SCOPE = "quotations-created-at-direct-conversion-v1" as const;
export const STATUS_METRIC_KEYS = {
  DRAFT: "draft",
  SENT: "sent",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  FOLLOW_UP: "followUp",
  EXPIRED: "expired",
  CANCELLED: "cancelled",
  ALL: "totalQuotation",
} as const;
export type QuotationListStatus = keyof typeof STATUS_METRIC_KEYS;
export const STATUS_LABELS: Record<QuotationListStatus, string> = {
  DRAFT: "Draft", SENT: "Sent", ACCEPTED: "Accepted", REJECTED: "Rejected",
  FOLLOW_UP: "Follow Up", EXPIRED: "Expired", CANCELLED: "Cancelled", ALL: "Total Quotations",
};

export function validCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
export function formatQuotationValue(value: unknown, decimals = 0): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "—";
  // Small positive numbers are not actual zero; never round them to a displayed 0.00.
  const threshold = 10 ** -decimals;
  if (decimals > 0 && value > 0 && value < threshold) return "<" + threshold.toFixed(decimals);
  return new Intl.NumberFormat("en-US", {minimumFractionDigits: decimals, maximumFractionDigits: decimals}).format(value);
}
export function formatQuotationDuration(value: unknown): string {
  const formatted = formatQuotationValue(value, 2);
  return formatted === "—" ? formatted : formatted + " days";
}

export interface QuotationListData extends AnalyticsPeriodData {
  quotationScope: typeof QUOTATION_SCOPE;
  status: QuotationListStatus;
  items: {
    id: string;
    quotationNumber: string | null;
    status: Exclude<QuotationListStatus, "ALL">;
    date: string;
    createdAt: string;
    customerCode: string | null;
    customerName: string | null;
    sampleOrders: number;
    salesOrders: number;
    sendingDays: number | null;
    sampleDays: number | null;
    salesDays: number | null;
  }[];
  pagination: {page: number; limit: number; total: number; totalPages: number};
}

export async function fetchQuotationList(
  fetchApi: (url: string, options?: RequestInit) => Promise<Response>,
  status: QuotationListStatus,
  period: AnalyticsPeriodData["period"],
  page: number,
  signal: AbortSignal,
): Promise<QuotationListData> {
  const limit = 20;
  const params = new URLSearchParams({status, periodStart: period.start, periodEnd: period.end, page: String(page), limit: String(limit)});
  const response = await fetchApi("/analytics/quotations/list?" + params, {signal, cache: "no-store"});
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    throw new Error(typeof body?.message === "string" ? body.message : "Gagal memuat quotation.");
  }
  const data = body.data as QuotationListData | undefined;
  const p = data?.pagination;
  const nullableString = (value: unknown) => value === null || typeof value === "string";
  const validDate = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value));
  const validDuration = (value: unknown) => value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
  if (!data || data.quotationScope !== QUOTATION_SCOPE || data.status !== status ||
      data.period?.start !== period.start || data.period?.end !== period.end ||
      !p || p.page !== page || p.limit !== limit || !validCount(p.total) || p.totalPages !== Math.ceil(p.total / limit) ||
      !Array.isArray(data.items) || data.items.length > limit ||
      data.items.some(row => !row || typeof row.id !== "string" || !row.id ||
        !Object.prototype.hasOwnProperty.call(STATUS_METRIC_KEYS, row.status) || (row.status as string) === "ALL" ||
        (status !== "ALL" && row.status !== status) || !validDate(row.createdAt) ||
        Date.parse(row.createdAt) < Date.parse(period.start) || Date.parse(row.createdAt) > Date.parse(period.end) ||
        !validDate(row.date) || !nullableString(row.quotationNumber) || !nullableString(row.customerCode) ||
        !nullableString(row.customerName) || !validCount(row.sampleOrders) || !validCount(row.salesOrders) ||
        !validDuration(row.sendingDays) || !validDuration(row.sampleDays) || !validDuration(row.salesDays)) ||
      new Set(data.items.map(row => row.id)).size !== data.items.length) {
    throw new Error("Respons quotation tidak sesuai status atau periode aktif.");
  }
  return data;
}

import type { AnalyticsPeriodData } from "../shared/periodComparison";

export const PIPELINE_SCOPE = "sales-orders-by-order-date-v1" as const;
export const STAGE_LABELS = {
  production: "Production",
  packaging: "Packaging",
  shipping: "Shipping",
  sendToCustomer: "Send to Customer",
  complete: "Complete",
} as const;
export type OperationStage = keyof typeof STAGE_LABELS;
export const STAGE_DESCRIPTIONS: Record<OperationStage, string> = {
  production: "Sales Orders dengan produksi IN_PRODUCTION.",
  packaging: "Sales Orders dengan shipment PREPARED. Status packaging tersendiri belum tersedia.",
  shipping: "Sales Orders dengan inbound shipment DISPATCHED / IN_TRANSIT.",
  sendToCustomer: "Sales Orders dengan outbound shipment dalam pengiriman atau tiba sebagian, belum complete.",
  complete: "Sales Orders berstatus COMPLETED.",
};
export interface OperationOrdersData extends AnalyticsPeriodData {
  stage: OperationStage;
  pipelineScope: typeof PIPELINE_SCOPE;
  items: {
    id: string;
    orderNumber: string | null;
    dateOrder: string;
    status: string;
    customerCode: string;
    customerName: string | null;
  }[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export async function fetchOperationOrders(
  fetchApi: (url: string, options?: RequestInit) => Promise<Response>,
  stage: OperationStage,
  period: AnalyticsPeriodData["period"],
  page: number,
  signal: AbortSignal,
): Promise<OperationOrdersData> {
  const limit = 20;
  const params = new URLSearchParams({
    stage, periodStart: period.start, periodEnd: period.end, page: String(page), limit: String(limit),
  });
  const response = await fetchApi("/analytics/operations/orders?" + params, { signal, cache: "no-store" });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) {
    throw new Error(typeof body?.message === "string" ? body.message : "Gagal memuat Sales Order.");
  }
  const data = body.data as OperationOrdersData | undefined;
  const pagination = data?.pagination;
  if (!data || data.pipelineScope !== PIPELINE_SCOPE || data.stage !== stage ||
      data.period?.start !== period.start || data.period?.end !== period.end ||
      !pagination || pagination.page !== page || pagination.limit !== limit ||
      !Number.isSafeInteger(pagination.total) || pagination.total < 0 ||
      pagination.totalPages !== Math.ceil(pagination.total / limit) ||
      !Array.isArray(data.items) || data.items.length > limit ||
      data.items.some(row => !row || typeof row.id !== "string" || !row.id ||
        typeof row.dateOrder !== "string" || !Number.isFinite(Date.parse(row.dateOrder)) ||
        typeof row.status !== "string") ||
      new Set(data.items.map(row => row.id)).size !== data.items.length) {
    throw new Error("Respons Sales Order tidak cocok dengan status/periode aktif.");
  }
  return data;
}

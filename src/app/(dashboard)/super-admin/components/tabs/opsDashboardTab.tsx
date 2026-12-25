"use client";

import { Truck } from "lucide-react";
import { useState, type ComponentProps } from "react";

import OpsLogisticsLateDeliveries from "../customer-analytic/opsLogisticsLateDeliveries";
import OpsLogisticsAverages from "../ops/opsLogisticsAverages";
import OpsLogisticsMetrics from "../ops/opsLogisticsMetrics";
import OpsLogisticsOrdersDialog from "../ops/opsLogisticsOrdersDialog";
import OpsTradeAverages, { type TradeAveragesData } from "../ops/opsTradeAverages";
import { PIPELINE_SCOPE, type OperationStage } from "../ops/opsOrderDrilldown";

import {
  AnalyticsPeriodFilter,
  useAnalyticsPeriod,
  type AnalyticsPeriodData,
} from "../shared/analyticsPeriodFilter";

import { PeriodComparisonTable } from "../shared/periodComparisonControls";
import { metricSpecs } from "../shared/periodComparison";

interface OpsAnalyticsData extends AnalyticsPeriodData {
  logistics: {
    pipelineScope: typeof PIPELINE_SCOPE;
    tradeAverages?: TradeAveragesData;
    metrics: NonNullable<ComponentProps<typeof OpsLogisticsMetrics>["data"]>;

    averages: ComponentProps<typeof OpsLogisticsAverages>["data"];

    lateDeliveries: ComponentProps<typeof OpsLogisticsLateDeliveries>["data"];
  };
}

const comparisonRows = [
  ...metricSpecs<OpsAnalyticsData, OpsAnalyticsData["logistics"]["metrics"]>(data => data.logistics.metrics, [
    ["production", "Production"], ["packaging", "Packaging"], ["shipping", "Shipping"],
    ["sendToCustomer", "Send to Customer"], ["complete", "Complete"],
  ]).map(row => ({
    ...row,
    value: (data: OpsAnalyticsData) => data.logistics.pipelineScope === PIPELINE_SCOPE ? row.value(data) : null,
  })),
  ...metricSpecs<OpsAnalyticsData, TradeAveragesData>(data => data.logistics.tradeAverages!, [
    ["avgProductionExportDays", "Average Production — Export", "days"],
    ["avgShippingExportDays", "Average Shipping — Export", "days"],
    ["avgProductionMerchantingDays", "Average Production — Merchanting", "days"],
    ["avgShippingMerchantingDays", "Average Shipping — Merchanting", "days"],
    ["exportOrders", "Export Sales Orders"],
    ["merchantingOrders", "Merchanting Sales Orders"],
    ["productionExportCount", "Valid Export Production Orders"],
    ["shippingExportCount", "Valid Export Shipping Orders"],
    ["productionMerchantingCount", "Valid Merchanting Production Orders"],
    ["shippingMerchantingCount", "Valid Merchanting Shipping Orders"],
    ["unclassifiedOrders", "Unclassified Trade Orders"],
  ]),
  ...metricSpecs<OpsAnalyticsData, NonNullable<OpsAnalyticsData["logistics"]["averages"]>>(data => data.logistics.averages!, [
    ["avgProductionImportDays", "Average Production — Import", "days"],
    ["avgShippingImportDays", "Average Shipping — Import", "days"],
    ["avgProductionDomesticDays", "Average Production — Domestic", "days"],
    ["avgShippingDomesticDays", "Average Shipping — Domestic", "days"],
    ["productionImportCount", "Import Production Records"],
    ["shippingImportCount", "Import Shipment Records"],
    ["productionDomesticCount", "Domestic Production Records"],
    ["shippingDomesticCount", "Domestic Shipment Records"],
    ["unclassifiedProductionCount", "Unclassified Production Records"],
    ["unclassifiedShippingCount", "Unclassified Shipment Records"],
  ]),
];

function OpsAnalyticsContent({ data }: { data: OpsAnalyticsData }) {
  const [stage, setStage] = useState<OperationStage | null>(null);
  return (
    <div className="min-w-0 space-y-6">
      {/* LOGISTICS METRICS */}
      {data.logistics.pipelineScope === PIPELINE_SCOPE ? (
        <>
          <OpsLogisticsMetrics data={data.logistics.metrics} onSelect={setStage} />
          <OpsLogisticsOrdersDialog stage={stage} period={data.period} expectedCount={stage ? data.logistics.metrics[stage] : 0} onClose={() => setStage(null)} />
        </>
      ) : <p role="alert" className="rounded-lg border p-3 text-sm text-destructive">Versi API Operational belum mendukung Sales Order drill-down. Perbarui API terlebih dahulu.</p>}

      <OpsTradeAverages data={data.logistics.tradeAverages} />

      {/* EXISTING IMPORT/DOMESTIC AVERAGES */}
      <OpsLogisticsAverages data={data.logistics.averages} />

      {/* LATE DELIVERIES */}
      <OpsLogisticsLateDeliveries data={data.logistics.lateDeliveries} />
    </div>
  );
}

export default function OpsDashboardTab() {
  const analytics = useAnalyticsPeriod<OpsAnalyticsData>(
    "/analytics/operations",
  );

  const { data } = analytics;

  const metrics = data?.logistics.metrics;

  const hasPipelineActivity = metrics
    ? [
        metrics.production,
        metrics.packaging,
        metrics.shipping,
        metrics.sendToCustomer,
        metrics.complete,
      ].some((value) => value > 0)
    : false;

  return (
    <div className="mt-6 min-w-0 space-y-6 pb-10 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl border bg-blue-50 p-3 dark:bg-blue-950/40">
          <Truck className="h-6 w-6 text-blue-600" />
        </div>

        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Operations Dashboard
          </h2>

          <p className="text-sm text-muted-foreground">
            Monitor produksi, pengiriman, fulfillment, dan performa logistik.
          </p>
        </div>
      </div>

      {/* FILTER & CONTENT */}
      <AnalyticsPeriodFilter
        state={analytics}
        comparisonDetails={comparison => <OpsAnalyticsContent data={comparison} />}
        comparisonContent={(primary, comparison, error, enabled) => (
          <PeriodComparisonTable enabled={enabled} primary={primary} comparison={comparison} error={error} rows={comparisonRows} />
        )}
        description="Filter produksi, pengiriman, dan performa logistik berdasarkan periode."
        emptyMessage={
          data?.logistics.pipelineScope === PIPELINE_SCOPE && metrics && !hasPipelineActivity
            ? "Tidak ada Sales Orders pada lima tahap untuk periode tanggal order ini. Order pada tahap lain atau durasi yang sudah selesai masih dapat tersedia."
            : null
        }>
        {data && <OpsAnalyticsContent data={data} />}
      </AnalyticsPeriodFilter>
    </div>
  );
}

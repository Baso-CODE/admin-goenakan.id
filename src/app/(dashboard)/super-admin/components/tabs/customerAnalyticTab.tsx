"use client";

import { UsersRound } from "lucide-react";
import type { ComponentProps } from "react";

import CustomerChannelOrderChart from "../customer-analytic/customerChannelOrderChart";
import CustomerComparisonGraphs from "../customer-analytic/customerComparisonGraphs";
import CustomerMetrics from "../customer-analytic/customerMetrics";
import CustomerRegionTable from "../customer-analytic/customerRegionTable";
import CustomerRetentionGraphs from "../customer-analytic/customerRetentionGraphs";

import {
  AnalyticsPeriodFilter,
  useAnalyticsPeriod,
  type AnalyticsPeriodData,
} from "../shared/analyticsPeriodFilter";

import { PeriodComparisonTable } from "../shared/periodComparisonControls";
import { metricSpecs, type MetricSpec } from "../shared/periodComparison";

interface CustomerAnalyticsData extends AnalyticsPeriodData {
  customerType: "all" | "B2B" | "B2C";
  metrics: ComponentProps<typeof CustomerMetrics>["data"];

  graphs: {
    retention: ComponentProps<typeof CustomerRetentionGraphs>["data"];

    comparison: ComponentProps<typeof CustomerComparisonGraphs>["data"];

    channelOrders: ComponentProps<typeof CustomerChannelOrderChart>["data"];
  };

  regionData: ComponentProps<typeof CustomerRegionTable>["data"];
}

const comparisonRows = metricSpecs<CustomerAnalyticsData, CustomerAnalyticsData["metrics"]>(data => data.metrics, [
  ["newCustomer", "New Customer"],
  ["returningCustomer", "Returning Customer"],
  ["totalUniqueCustomer", "Total Unique Customers"],
]);

function comparisonMoneyRows(primary: CustomerAnalyticsData, comparison: CustomerAnalyticsData | null): MetricSpec<CustomerAnalyticsData>[] {
  const rows: MetricSpec<CustomerAnalyticsData>[] = [];
  for (const [key, label] of [
    ["clvByCurrency", "Observed CLV"],
    ["cacByCurrency", "Customer Acquisition Cost"],
    ["marketingByCurrency", "Marketing Cost"],
  ] as const) {
    const currencies = [...new Set([...Object.keys(primary.metrics[key]), ...Object.keys(comparison?.metrics[key] ?? {})])].sort();
    if (currencies.length === 0) rows.push({label, value: () => null});
    for (const code of currencies) rows.push({
      label: label + " (" + code + ")", value: data => data.metrics[key][code] ?? null,
      format: "money", currency: () => code,
    });
  }
  return rows;
}

function CustomerAnalyticsContent({ data }: { data: CustomerAnalyticsData }) {
  return (
    <div className="min-w-0 space-y-6">
      {/* CUSTOMER METRICS */}
      <CustomerMetrics data={data.metrics} />

      {/* RETENTION */}
      <CustomerRetentionGraphs data={data.graphs.retention} />

      {/* NEW VS RETURNING */}
      <CustomerComparisonGraphs data={data.graphs.comparison} />

      {/* ORDER BY CHANNEL */}
      <CustomerChannelOrderChart data={data.graphs.channelOrders} />

      {/* CUSTOMER REGION */}
      <CustomerRegionTable data={data.regionData} />
    </div>
  );
}

export default function CustomerAnalyticTab() {
  const analytics = useAnalyticsPeriod<CustomerAnalyticsData>(
    "/analytics/customers",
    true,
  );

  const { data } = analytics;

  return (
    <div className="mt-6 min-w-0 space-y-6 pb-10 animate-in fade-in duration-500">
      {/* HEADER */}
      <div className="flex items-center gap-3">
        <div className="rounded-xl border bg-blue-50 p-3 dark:bg-blue-950/40">
          <UsersRound className="h-6 w-6 text-blue-600" />
        </div>

        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Customer Analytics
          </h2>

          <p className="text-sm text-muted-foreground">
            Pantau pertumbuhan, retensi, dan distribusi pelanggan perusahaan.
          </p>
        </div>
      </div>

      {/* FILTER & CONTENT */}
      <AnalyticsPeriodFilter
        state={analytics}
        comparisonDetails={comparison => <CustomerAnalyticsContent data={comparison} />}
        comparisonContent={(primary, comparison, error, enabled) => (
          <PeriodComparisonTable enabled={enabled} primary={primary} comparison={comparison} error={error} rows={[...comparisonRows, ...comparisonMoneyRows(primary, comparison)]} />
        )}
        description="Filter periode dan tipe pelanggan berlaku pada seluruh metrik dan grafik."
        emptyMessage={
          data?.metrics.totalUniqueCustomer === 0
            ? "Tidak ada order pelanggan pada periode dan filter aktif. Grafik churn masih dapat memiliki data historis yang memenuhi kohort."
            : null
        }>
        {data && <CustomerAnalyticsContent data={data} />}
      </AnalyticsPeriodFilter>
    </div>
  );
}

"use client";

import { FileText } from "lucide-react";
import { useState } from "react";
import QuotationMetrics, { type QuotationMetricsData, type QuotationQualityData } from "../ quotation-analytic/quotationMetrics";
import QuotationListDialog from "../ quotation-analytic/quotationListDialog";
import { QUOTATION_SCOPE, STATUS_METRIC_KEYS, validCount, type QuotationListStatus } from "../ quotation-analytic/quotationDrilldown";
import { AnalyticsPeriodFilter, useAnalyticsPeriod, type AnalyticsPeriodData } from "../shared/analyticsPeriodFilter";
import { PeriodComparisonTable } from "../shared/periodComparisonControls";
import { metricSpecs } from "../shared/periodComparison";

interface QuotationAnalyticsData extends AnalyticsPeriodData {
  quotationScope?: typeof QUOTATION_SCOPE;
  metrics: QuotationMetricsData;
  quality?: QuotationQualityData;
}
const comparisonRows = metricSpecs<QuotationAnalyticsData, QuotationMetricsData>(data => data.metrics, [
  ["totalQuotation", "Total Quotations"], ["draft", "Draft"], ["sent", "Sent"], ["accepted", "Accepted"], ["rejected", "Rejected"],
  ["followUp", "Follow Up"], ["expired", "Expired"], ["cancelled", "Cancelled"],
  ["totalSampleOrders", "Sample Orders"], ["totalSalesOrders", "Sales Orders"],
  ["convertedToSample", "Converted to Sample"], ["convertedToSales", "Converted to Sales"],
  ["avgSendingLeadTimeDays", "Average Sending Lead Time", "preciseDays"],
  ["avgAcceptedToSampleDays", "Average Accepted to Sample Lead Time", "preciseDays"],
  ["avgAcceptedToSalesDays", "Average Accepted to Sales Lead Time", "preciseDays"],
  ["quotationToSampleRate", "Quotation to Sample Rate", "precisePercent"],
  ["quotationToSalesRate", "Quotation to Sales Rate", "precisePercent"],
  ["uniqueSampleConversionRate", "Unique Sample Conversion Rate", "precisePercent"],
  ["uniqueSalesConversionRate", "Unique Sales Conversion Rate", "precisePercent"],
  ["sendingLeadTimeCount", "Sending Lead Time Records"], ["sampleLeadTimeCount", "Sample Lead Time Records"], ["salesLeadTimeCount", "Sales Lead Time Records"],
]).map(row => ({
  ...row,
  value: (data: QuotationAnalyticsData) => data.quotationScope === QUOTATION_SCOPE ? row.value(data) : null,
}));

function QuotationContent({data}: {data: QuotationAnalyticsData}) {
  const [status, setStatus] = useState<QuotationListStatus | null>(null);
  if (data.quotationScope !== QUOTATION_SCOPE) {
    return <p role="alert" className="rounded-lg border p-3 text-sm text-destructive">Versi API Quotation belum mendukung metrik GAR-DASH4. Perbarui API terlebih dahulu.</p>;
  }
  const count = status ? data.metrics?.[STATUS_METRIC_KEYS[status]] : null;
  return <>
    <QuotationMetrics data={data.metrics} quality={data.quality} onSelect={setStatus} />
    <QuotationListDialog status={validCount(count) ? status : null} period={data.period} expectedCount={validCount(count) ? count : 0} onClose={() => setStatus(null)} />
  </>;
}

export default function QuotationAnalyticTab() {
  const analytics = useAnalyticsPeriod<QuotationAnalyticsData>("/analytics/quotations");
  return (
    <div className="mt-6 min-w-0 space-y-6 pb-10 animate-in fade-in duration-500">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border bg-blue-50 p-3 dark:bg-blue-950/50"><FileText className="h-6 w-6 text-blue-600" /></div>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Quotation Analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">Monitor quotation performance, lead time, and order conversion.</p>
        </div>
      </div>
      <AnalyticsPeriodFilter state={analytics}
        description="Filter quotation dan konversi berdasarkan periode."
        emptyMessage={analytics.data?.quotationScope === QUOTATION_SCOPE && analytics.data?.metrics.totalQuotation === 0 ? "Tidak ada quotation pada periode utama." : null}
        comparisonContent={(primary, comparison, error, enabled) => (
          <PeriodComparisonTable enabled={enabled} primary={primary} comparison={comparison} error={error} rows={comparisonRows} />
        )}
        comparisonDetails={comparison => <QuotationContent key={comparison.period.start + comparison.period.end} data={comparison} />}>
        {analytics.data && <QuotationContent key={analytics.data.period.start + analytics.data.period.end} data={analytics.data} />}
      </AnalyticsPeriodFilter>
    </div>
  );
}

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateOnlyPicker } from "@/components/ui/date-only-picker";
import { earlierDateOnly } from "@/lib/dateOnly";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useId } from "react";
import {
  type AnalyticsPeriodData,
  type MetricSpec,
  type PeriodSelection,
  formatMetric,
  formatWibPeriod,
  jakartaDate,
  metricDelta,
  periodDayCount,
} from "./periodComparison";

export function ComparisonDateFields({ value, onChange, disabled = false }: {
  value: PeriodSelection;
  onChange: (patch: Partial<PeriodSelection>) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="w-full space-y-3 border-t pt-3">
      <div className="flex items-center gap-2">
        <Checkbox id={id} checked={value.compareEnabled}
          disabled={disabled} onCheckedChange={checked => onChange(checked === true
            ? {compareEnabled: true, range: "custom"}
            : {compareEnabled: false})} />
        <Label htmlFor={id}>Compare periods</Label>
      </div>
      {value.compareEnabled && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full space-y-1 sm:w-[170px]">
            <label htmlFor={id + "-start"} className="text-xs font-medium text-muted-foreground">Comparison Start Date</label>
            <DateOnlyPicker id={id + "-start"} disabled={disabled}
              value={value.compareStartDate} max={earlierDateOnly(value.compareEndDate, jakartaDate())}
              today={jakartaDate()} onChange={date => onChange({compareStartDate: date})} />
          </div>
          <div className="w-full space-y-1 sm:w-[170px]">
            <label htmlFor={id + "-end"} className="text-xs font-medium text-muted-foreground">Comparison End Date</label>
            <DateOnlyPicker id={id + "-end"} disabled={disabled}
              value={value.compareEndDate} min={value.compareStartDate || undefined} max={jakartaDate()}
              today={jakartaDate()} onChange={date => onChange({compareEndDate: date})} />
          </div>
          <p className="text-xs text-muted-foreground">Tanggal utama dan pembanding independen, inklusif dalam WIB.</p>
        </div>
      )}
    </div>
  );
}

export function PeriodComparisonTable<T extends AnalyticsPeriodData>({
  enabled, primary, comparison, error, rows,
}: {
  enabled: boolean;
  primary: T;
  comparison: T | null;
  error: string | null;
  rows: MetricSpec<T>[];
}) {
  if (!enabled) return null;
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Period Comparison</CardTitle>
        <p className="text-xs text-muted-foreground">Metrik dihitung terpisah untuk masing-masing rentang, menggunakan filter aktif yang sama.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {error || !comparison ? (
          <p role="alert" className="rounded-lg border border-red-200 p-3 text-sm text-destructive">
            Periode pembanding tidak tersedia: {error || "API tidak mengembalikan data."} Data periode utama tetap ditampilkan. Gunakan Refresh / Apply Filter untuk mencoba lagi.
          </p>
        ) : (
          <>
            {periodDayCount(primary.period) !== periodDayCount(comparison.period) && (
              <p className="rounded-md border p-2 text-xs text-muted-foreground">
                Durasi periode berbeda ({periodDayCount(primary.period)} vs {periodDayCount(comparison.period)} hari). Selisih total bukan pertumbuhan yang dinormalisasi per hari.
              </p>
            )}
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[660px] text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th scope="col" className="p-3">Metric</th>
                    <th scope="col" className="p-3 text-right">Primary<span className="block mt-1 text-xs font-normal text-muted-foreground">{formatWibPeriod(primary.period)}</span></th>
                    <th scope="col" className="p-3 text-right">Comparison<span className="block mt-1 text-xs font-normal text-muted-foreground">{formatWibPeriod(comparison.period)}</span></th>
                    <th scope="col" className="p-3 text-right">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => (
                    <tr key={row.label} className="border-t">
                      <th scope="row" className="p-3 text-left font-medium">{row.label}</th>
                      <td className="p-3 text-right tabular-nums">{formatMetric(row.value(primary), row.format, row.currency?.(primary))}</td>
                      <td className="p-3 text-right tabular-nums">{formatMetric(row.value(comparison), row.format, row.currency?.(comparison))}</td>
                      <td className="p-3 text-right tabular-nums">{metricDelta(row, primary, comparison)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Difference = Primary − Comparison. — berarti nilai tidak tersedia atau nominal tidak sebanding; pp = percentage points.</p>
            {rows.some(row => row.format === "legacyNominal") && (
              <p className="text-xs text-muted-foreground">Nominal existing API ditampilkan tanpa label mata uang atau selisih: endpoint ini belum memisahkan/mengonversi agregat lintas mata uang.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

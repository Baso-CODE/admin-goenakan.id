"use client";

import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Hammer, PackageOpen, Send, Truck } from "lucide-react";
import { STAGE_LABELS, STAGE_DESCRIPTIONS, type OperationStage } from "./opsOrderDrilldown";

export type LogisticsMetricsData = Record<OperationStage, number>;
const cards = [
  { key: "production", Icon: Hammer, color: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-200" },
  { key: "packaging", Icon: PackageOpen, color: "bg-amber-50 text-amber-600 dark:bg-amber-950/40" },
  { key: "shipping", Icon: Truck, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40" },
  { key: "sendToCustomer", Icon: Send, color: "bg-purple-50 text-purple-600 dark:bg-purple-950/40" },
  { key: "complete", Icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40" },
] as const;

export default function OpsLogisticsMetrics({ data, onSelect }: {
  data: LogisticsMetricsData;
  onSelect: (stage: OperationStage) => void;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">A. Logistics</h2>
      <p className="text-xs text-muted-foreground">Sales Order unik berdasarkan tanggal order dan status saat ini. Order parsial dapat masuk lebih dari satu tahap.</p>
      <Card className="min-w-0 shadow-sm">
        <CardContent className="p-0">
          <div className="grid grid-cols-2 divide-x divide-y md:grid-cols-5 md:divide-y-0">
            {cards.map(({key, Icon, color}) => (
              <button key={key} type="button" onClick={() => onSelect(key)}
                aria-label={STAGE_LABELS[key] + ", " + data[key] + " Sales Orders. View orders"}
                title={STAGE_DESCRIPTIONS[key]}
                className="flex min-w-0 flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:p-6">
                <span className={"rounded-full p-3 " + color}><Icon className="h-5 w-5" /></span>
                <span className="text-sm font-semibold text-muted-foreground">{STAGE_LABELS[key]}</span>
                <span className="text-xl font-bold tabular-nums">{Number.isFinite(data[key]) ? data[key].toLocaleString("id-ID") : "—"}</span>
                <span className="text-xs font-medium text-primary underline underline-offset-4">View orders</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

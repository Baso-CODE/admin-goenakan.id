"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import React from "react";
import {
  formatIdr,
  formatInt,
  MarketingAnalyticsResponse,
} from "./marketingDashboard.types";

const FUNNEL_COLORS = [
  "bg-blue-600",
  "bg-indigo-600",
  "bg-violet-600",
  "bg-amber-600",
  "bg-emerald-600",
];

export function MarketingLeadJourney({
  leadJourney,
}: {
  leadJourney: MarketingAnalyticsResponse["leadJourney"];
}) {
  const maxCount = Math.max(1, ...leadJourney.steps.map((s) => s.count));

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-stone-900">B. Lead Journey</h2>
        <p className="text-xs text-stone-500">
          Leads &gt; Quotation &gt; Sample &gt; Sales Order &gt; Paid (persen dihitung terhadap total leads)
        </p>
      </div>

      {/* Funnel Bars */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Lead Journey Funnel</CardTitle>
          <CardDescription className="text-xs">
            Setiap tahap menampilkan jumlah, % dari total leads, dan % konversi dari langkah sebelumnya
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {leadJourney.steps.map((step, idx) => {
            const widthPct = Math.max(4, Math.round((step.count / maxCount) * 100));
            return (
              <div key={step.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-800">{step.label}</span>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="font-bold text-stone-900">{formatInt(step.count)}</span>
                    <span className="text-stone-500">{step.pctOfLeads}% dari leads</span>
                    {idx > 0 && (
                      <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        {step.pctOfPrevStep}% dr tahap sblm
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-full h-3.5 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${FUNNEL_COLORS[idx] || "bg-emerald-600"}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Matrix by Lead Temperature */}
      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Journey per Lead Temperature</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader className="bg-stone-50">
              <TableRow>
                <TableHead className="text-xs">Lead Temperature</TableHead>
                <TableHead className="text-xs text-right">Leads</TableHead>
                <TableHead className="text-xs text-right">Quotation</TableHead>
                <TableHead className="text-xs text-right">% Quotation</TableHead>
                <TableHead className="text-xs text-right">Sample</TableHead>
                <TableHead className="text-xs text-right">% Sample</TableHead>
                <TableHead className="text-xs text-right">Sales Order</TableHead>
                <TableHead className="text-xs text-right">% Sales Order</TableHead>
                <TableHead className="text-xs text-right">Paid</TableHead>
                <TableHead className="text-xs text-right">% Paid</TableHead>
                <TableHead className="text-xs text-right">Revenue</TableHead>
                <TableHead className="text-xs text-right">Avg Days to Paid</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leadJourney.byTemperature.map((row) => {
                const isTotal = row.temperature === "TOTAL";
                return (
                  <TableRow
                    key={row.temperature}
                    className={isTotal ? "bg-stone-50 font-bold" : ""}
                  >
                    <TableCell className="text-xs font-medium">{row.label}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatInt(row.leads)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatInt(row.quotation)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{row.pctQuotation}%</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatInt(row.sample)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{row.pctSample}%</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatInt(row.salesOrder)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{row.pctSalesOrder}%</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatInt(row.paid)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">{row.pctPaid}%</TableCell>
                    <TableCell className="text-xs text-right font-mono">{formatIdr(row.revenue)}</TableCell>
                    <TableCell className="text-xs text-right font-mono">
                      {row.avgDaysToPaid !== null ? `${row.avgDaysToPaid} hr` : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
}
